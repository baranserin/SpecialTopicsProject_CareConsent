package com.careconsent.gateway.storage;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.keys.WrappedKey;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.manifest.StorageManifestRepository;

/**
 * Stores record versions (encrypt, pin, record in the protected manifest; FR-06, FR-07, FR-08) and
 * loads them back with verify-before-decrypt (FR-09).
 *
 * <p>{@link #store} runs, in this order:
 * <ol>
 * <li>validate the input; nothing is touched if it is invalid;</li>
 * <li>generate a fresh versionId and a fresh 256-bit DEK, and wrap the DEK under the KEK (so a missing
 * KEK stops the store before anything reaches IPFS);</li>
 * <li>encrypt the plaintext into a CCE1 envelope with AAD = versionId, then zero the DEK;</li>
 * <li>compute {@code ciphertextDigest = SHA-256(envelope)};</li>
 * <li>pin the envelope on both private IPFS nodes;</li>
 * <li>write the manifest row with the CID sealed under the KEK; if that fails, the pins are removed
 * again and the store fails.</li>
 * </ol>
 * The result is the {@code registerVersion} payload for the patient's wallet. The CID never leaves
 * this class except encrypted into the manifest.
 */
@Service
public class StoragePipeline {

	private static final Logger log = LoggerFactory.getLogger(StoragePipeline.class);

	/** Field name used as AAD domain when sealing the CID into the manifest. */
	static final String CID_FIELD = "cid";

	/** FHIR R4 resource types the prototype accepts (FR-03). */
	public static final Set<String> RESOURCE_TYPES = Set.of("AllergyIntolerance", "Condition",
			"MedicationStatement", "Observation");

	/** Largest plaintext one version may carry; matches the envelope limit. */
	public static final int MAX_PLAINTEXT_BYTES = 16 * 1024 * 1024;

	private static final Pattern MAPPING_VERSION = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._:-]{0,63}");

	private final KeyService keys;

	private final AesGcmCipher cipher;

	private final EncryptedObjectStore objects;

	private final StorageManifestRepository manifest;

	private final Clock clock;

	@Autowired
	public StoragePipeline(KeyService keys, AesGcmCipher cipher, EncryptedObjectStore objects,
			StorageManifestRepository manifest) {
		this(keys, cipher, objects, manifest, Clock.systemUTC());
	}

	StoragePipeline(KeyService keys, AesGcmCipher cipher, EncryptedObjectStore objects,
			StorageManifestRepository manifest, Clock clock) {
		this.keys = keys;
		this.cipher = cipher;
		this.objects = objects;
		this.manifest = manifest;
		this.clock = clock;
	}

	/**
	 * Encrypts and stores one record version.
	 *
	 * @param owner patient wallet that will register the version
	 * @param plaintext serialised record payload (synthetic data only)
	 * @param resourceType FHIR resource type of the record, one of {@link #RESOURCE_TYPES}
	 * @param mappingVersion version of the mapping that produced the payload
	 * @param replacesVersionId predecessor of a correction; {@code null} or {@link Bytes32#ZERO} for a new record
	 * @return the registration payload for {@code RecordRegistry.registerVersion}
	 * @throws ValidationFailedException if the input is invalid
	 * @throws com.careconsent.gateway.keys.KeyServiceException if no KEK is available
	 * @throws StorageUnavailableException if the envelope cannot be pinned on both nodes
	 * @throws org.springframework.dao.DataAccessException if the manifest cannot be written
	 */
	public StoredVersion store(EvmAddress owner, byte[] plaintext, String resourceType, String mappingVersion,
			Bytes32 replacesVersionId) {
		Bytes32 replaces = replacesVersionId == null ? Bytes32.ZERO : replacesVersionId;
		validate(owner, plaintext, resourceType, mappingVersion);
		if (!replaces.isZero()) {
			requireCorrectablePredecessor(owner, resourceType, replaces);
		}

		Bytes32 versionId = OpaqueIds.newVersionId();
		WrappedKey wrapped;
		byte[] envelope;
		try (DataKey dek = keys.generateDek()) {
			wrapped = keys.wrap(versionId, dek);
			envelope = cipher.encryptEnvelope(dek, versionId, plaintext);
		}
		Bytes32 digest = Digests.sha256(envelope);

		Cid cid = objects.put(envelope);
		try {
			byte[] sealedCid = keys.sealField(CID_FIELD, versionId, cid.value().getBytes(StandardCharsets.US_ASCII));
			manifest.insert(new StorageManifestEntry(versionId, owner, resourceType, replaces, sealedCid,
					wrapped.toBytes(), digest, mappingVersion, clock.instant().truncatedTo(ChronoUnit.MICROS), false));
		}
		catch (RuntimeException ex) {
			objects.discardQuietly(cid);
			throw ex;
		}
		log.info("Stored record version {} ({} bytes of ciphertext)", versionId, envelope.length);
		return new StoredVersion(versionId, digest, replaces);
	}

	/**
	 * A correction (FR-15, S11) must name a version this owner stored, of the same resource type. The
	 * correction itself is an ordinary new version: fresh versionId, DEK, nonce, digest and CID. The
	 * predecessor's manifest row is never modified, so earlier records cannot change silently.
	 *
	 * <p>A missing predecessor and another patient's version get the same answer, so a caller cannot
	 * probe which versionIds exist.
	 */
	private void requireCorrectablePredecessor(EvmAddress owner, String resourceType, Bytes32 replaces) {
		StorageManifestEntry predecessor = manifest.findByVersionId(replaces)
				.filter(entry -> entry.owner().equals(owner))
				.orElseThrow(() -> new ValidationFailedException(
						"replacesVersionId does not name a stored version of this owner"));
		if (!predecessor.resourceType().equals(resourceType)) {
			throw new ValidationFailedException("a correction must keep the resourceType of the version it replaces");
		}
	}

	/**
	 * Retrieves, verifies and decrypts one record version (FR-09, decision D6).
	 *
	 * <p>Order: manifest entry → parse the wrapped key → recover the CID → fetch the envelope → compare
	 * {@code SHA-256(envelope)} with the manifest digest → only then unwrap the DEK and decrypt. Every
	 * failure throws and no plaintext, not even part of it, is returned.
	 *
	 * @throws UnknownVersionException if the manifest has no entry for {@code versionId}
	 * @throws IntegrityException if the manifest entry or the stored envelope fails any check
	 * @throws StorageUnavailableException if neither IPFS node can return the envelope
	 * @throws com.careconsent.gateway.keys.KeyServiceException if no KEK is available
	 */
	public LoadedVersion load(Bytes32 versionId) {
		if (versionId == null || versionId.isZero()) {
			throw new ValidationFailedException("versionId must be a non-zero bytes32");
		}
		StorageManifestEntry entry = manifest.findByVersionId(versionId).orElseThrow(UnknownVersionException::new);
		WrappedKey wrapped = WrappedKey.fromBytes(entry.wrappedKey());
		Cid cid = recoverCid(entry);

		byte[] envelope = objects.get(cid);
		verifyDigest(entry.ciphertextDigest(), envelope);

		byte[] plaintext;
		try (DataKey dek = keys.unwrap(versionId, wrapped)) {
			plaintext = cipher.decryptEnvelope(dek, versionId, envelope);
		}
		log.debug("Loaded and verified record version {}", versionId);
		return new LoadedVersion(entry.versionId(), entry.owner(), entry.resourceType(), entry.replacesVersionId(),
				entry.ciphertextDigest(), entry.mappingVersion(), entry.createdAt(), entry.retired(), plaintext);
	}

	private Cid recoverCid(StorageManifestEntry entry) {
		byte[] raw = keys.openField(CID_FIELD, entry.versionId(), entry.cidEncrypted());
		try {
			return Cid.of(new String(raw, StandardCharsets.US_ASCII));
		}
		catch (IllegalArgumentException ex) {
			throw new IntegrityException("manifest CID is not a valid CID");
		}
	}

	/** Constant-time comparison of the envelope digest with the expected one. */
	private static void verifyDigest(Bytes32 expected, byte[] envelope) {
		Bytes32 actual = Digests.sha256(envelope);
		if (!MessageDigest.isEqual(expected.toBytes(), actual.toBytes())) {
			throw new IntegrityException("ciphertext digest does not match the manifest");
		}
	}

	private static void validate(EvmAddress owner, byte[] plaintext, String resourceType, String mappingVersion) {
		if (owner == null) {
			throw new ValidationFailedException("ownerAddress is required");
		}
		if (plaintext == null || plaintext.length == 0) {
			throw new ValidationFailedException("record payload is required");
		}
		if (plaintext.length > MAX_PLAINTEXT_BYTES) {
			throw new ValidationFailedException("record payload exceeds 16 MiB");
		}
		if (resourceType == null || !RESOURCE_TYPES.contains(resourceType)) {
			throw new ValidationFailedException("resourceType must be one of " + RESOURCE_TYPES.stream().sorted().toList());
		}
		if (mappingVersion == null || !MAPPING_VERSION.matcher(mappingVersion).matches()) {
			throw new ValidationFailedException("mappingVersion must be 1-64 letters, digits or . _ : -");
		}
	}
}
