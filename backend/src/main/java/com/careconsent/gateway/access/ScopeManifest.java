package com.careconsent.gateway.access;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.chain.VersionAnchors;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.manifest.StorageManifestRepository;
import com.careconsent.gateway.records.NotYourVersionException;

/**
 * Immutable scope manifests (FR-11): the exact version list a patient approves, keyed by its on-chain
 * {@code scopeCommitment}.
 *
 * <p>The patient registers the list before signing {@code grantAccess}; a grant only carries the 32-byte
 * commitment, so this is where the gateway learns which versions it covers. Registration accepts only
 * the patient's own versions that are registered on chain by that patient with the stored digest and
 * not retired. The list is sealed under the KEK with the commitment as AAD and never changes: registering
 * the same list again returns the same commitment.
 *
 * <p>{@link #find} recomputes the commitment from the stored list and patient on every read, so a row
 * whose list was swapped (C14) is refused rather than trusted.
 */
@Service
public class ScopeManifest {

	private static final Logger log = LoggerFactory.getLogger(ScopeManifest.class);

	/** AAD domain of the sealed version list. */
	static final String FIELD = "scope-versions";

	/** Upper bound on one scope; a grant covers a patient's own records, not a bulk export. */
	public static final int MAX_VERSIONS = 256;

	private final JdbcClient jdbc;

	private final KeyService keys;

	private final StorageManifestRepository manifest;

	private final VersionAnchors anchors;

	private final Clock clock;

	@Autowired
	public ScopeManifest(JdbcClient jdbc, KeyService keys, StorageManifestRepository manifest, VersionAnchors anchors) {
		this(jdbc, keys, manifest, anchors, Clock.systemUTC());
	}

	ScopeManifest(JdbcClient jdbc, KeyService keys, StorageManifestRepository manifest, VersionAnchors anchors,
			Clock clock) {
		this.jdbc = jdbc;
		this.keys = keys;
		this.manifest = manifest;
		this.anchors = anchors;
		this.clock = clock;
	}

	/**
	 * Records the scope of {@code patient} over {@code versionIds} and returns it with its commitment.
	 *
	 * @throws ValidationFailedException if the list is empty, too long, or has zero or duplicate entries
	 * @throws NotYourVersionException if a version is unknown or belongs to another patient
	 * @throws ScopeRejectedException if a version is not registered by the patient, mismatches, or is retired
	 */
	public Scope register(EvmAddress patient, Collection<Bytes32> versionIds) {
		List<Bytes32> sorted = ScopeCommitment.sortedVersionIds(versionIds);
		if (sorted.size() > MAX_VERSIONS) {
			throw new ValidationFailedException("a scope may name at most " + MAX_VERSIONS + " versions");
		}
		for (Bytes32 versionId : sorted) {
			requireShareable(patient, versionId);
		}
		Bytes32 commitment = ScopeCommitment.compute(patient, sorted);
		Optional<Scope> existing = find(commitment);
		if (existing.isPresent()) {
			return existing.get();
		}
		try {
			jdbc.sql("INSERT INTO scope_manifest (scope_commitment, patient_address, version_ids_sealed, created_at) "
					+ "VALUES (:commitment, :patient, :sealed, :createdAt)")
					.param("commitment", commitment.toBytes())
					.param("patient", patient.value())
					.param("sealed", keys.sealField(FIELD, commitment, encode(sorted)))
					.param("createdAt", OffsetDateTime.now(clock).withOffsetSameInstant(ZoneOffset.UTC))
					.update();
		}
		catch (DuplicateKeyException ex) {
			return find(commitment).orElseThrow(() -> ex); // registered concurrently with the same list
		}
		log.info("Registered scope {} with {} version(s) for {}", commitment, sorted.size(), patient);
		return new Scope(commitment, patient, sorted);
	}

	/**
	 * The stored scope behind {@code commitment}, re-verified against it.
	 *
	 * @throws IntegrityException if the stored list was altered or no longer hashes to the commitment
	 */
	public Optional<Scope> find(Bytes32 commitment) {
		record Row(String patient, byte[] sealed) {
		}
		Optional<Row> row = jdbc.sql("SELECT patient_address, version_ids_sealed FROM scope_manifest "
				+ "WHERE scope_commitment = :commitment")
				.param("commitment", commitment.toBytes())
				.query((rs, i) -> new Row(rs.getString(1), rs.getBytes(2)))
				.optional();
		if (row.isEmpty()) {
			return Optional.empty();
		}
		EvmAddress patient = EvmAddress.of(row.get().patient());
		List<Bytes32> versionIds = decode(keys.openField(FIELD, commitment, row.get().sealed()));
		Bytes32 recomputed;
		try {
			recomputed = ScopeCommitment.compute(patient, versionIds);
		}
		catch (ValidationFailedException ex) {
			throw new IntegrityException("stored scope list is not a valid scope");
		}
		if (!recomputed.equals(commitment) || !ScopeCommitment.sortedVersionIds(versionIds).equals(versionIds)) {
			throw new IntegrityException("stored scope list does not match its commitment");
		}
		return Optional.of(new Scope(commitment, patient, versionIds));
	}

	private void requireShareable(EvmAddress patient, Bytes32 versionId) {
		StorageManifestEntry entry = manifest.findByVersionId(versionId).filter(e -> e.owner().equals(patient))
				.orElseThrow(NotYourVersionException::new);
		AnchoredVersion anchored = anchors.anchoredVersion(versionId)
				.orElseThrow(() -> new ScopeRejectedException("version " + versionId.toHex() + " is not registered on chain yet"));
		if (!anchored.owner().equals(patient) || !anchored.ciphertextDigest().equals(entry.ciphertextDigest())) {
			throw new ScopeRejectedException("version " + versionId.toHex() + " is registered with other details than stored");
		}
		if (anchored.retired()) {
			throw new ScopeRejectedException("version " + versionId.toHex() + " is retired and cannot be shared");
		}
	}

	static byte[] encode(List<Bytes32> versionIds) {
		byte[] out = new byte[versionIds.size() * Bytes32.LENGTH];
		for (int i = 0; i < versionIds.size(); i++) {
			System.arraycopy(versionIds.get(i).toBytes(), 0, out, i * Bytes32.LENGTH, Bytes32.LENGTH);
		}
		return out;
	}

	static List<Bytes32> decode(byte[] bytes) {
		if (bytes.length == 0 || bytes.length % Bytes32.LENGTH != 0) {
			throw new IntegrityException("stored scope list has an invalid length");
		}
		List<Bytes32> out = new ArrayList<>(bytes.length / Bytes32.LENGTH);
		for (int off = 0; off < bytes.length; off += Bytes32.LENGTH) {
			byte[] id = new byte[Bytes32.LENGTH];
			System.arraycopy(bytes, off, id, 0, Bytes32.LENGTH);
			out.add(Bytes32.of(id));
		}
		return out;
	}
}
