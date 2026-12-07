package com.careconsent.gateway.access;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ChainTime;
import com.careconsent.gateway.chain.ConsentChain;
import com.careconsent.gateway.chain.ConsentGrant;
import com.careconsent.gateway.chain.ConsentReads;
import com.careconsent.gateway.chain.GrantStatus;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.chain.ResearchRequest;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.manifest.StorageManifestRepository;

/**
 * The gateway's consent check (FR-11, FR-12, FR-15, NFR-02): may {@code caller} receive
 * {@code requestedVersionIds} of {@code patient} for {@code purpose} under {@code grantId}?
 *
 * <p>Every chain read comes from one fresh snapshot, so "now" is that block's timestamp and the decision
 * never mixes two chain states or the server clock. In this order, stopping at the first failure:
 * <ol>
 * <li>the request names at least one version and no version twice;</li>
 * <li>the grant exists on chain, its grantee is the caller, its purpose is the requested purpose, and its
 * owner is the patient asked about;</li>
 * <li>it is neither revoked nor expired at the snapshot's block ({@code now < expiresAt});</li>
 * <li>the scope manifest for its commitment exists and still hashes to that commitment over the
 * <em>complete</em> list, before any membership check;</li>
 * <li>{@code ConsentManager.isAccessAuthorized} agrees with the same tuple;</li>
 * <li>every requested version is in that list;</li>
 * <li>every requested version is stored for the patient, registered by the patient with the stored
 * digest, and not retired.</li>
 * </ol>
 * The guard reads no key and decrypts nothing: a denial happens before any key or content is touched.
 * If the chain cannot be read the check throws instead of deciding, which the API reports as
 * {@code UNAVAILABLE} (fail closed).
 */
@Service
public class ConsentGuard {

	private static final Logger log = LoggerFactory.getLogger(ConsentGuard.class);

	private final ConsentChain chain;

	private final ScopeManifest scopes;

	private final StorageManifestRepository manifest;

	public ConsentGuard(ConsentChain chain, ScopeManifest scopes, StorageManifestRepository manifest) {
		this.chain = chain;
		this.scopes = scopes;
		this.manifest = manifest;
	}

	/**
	 * @param grantId the grant the caller presents, may be {@code null} (denied)
	 * @param caller the signed-in wallet
	 * @param purpose what the caller wants the data for
	 * @param patient whose data is asked for
	 * @param requestedVersionIds the versions to release; a subset of the grant's scope is allowed
	 * @throws com.careconsent.gateway.chain.ChainUnavailableException if the chain cannot be read
	 */
	public ConsentDecision check(Bytes32 grantId, EvmAddress caller, Purpose purpose, EvmAddress patient,
			List<Bytes32> requestedVersionIds) {
		ConsentReads reads = chain.reads();
		ConsentDecision decision = decide(reads, grantId, caller, purpose, patient,
				requestedVersionIds == null ? List.of() : requestedVersionIds);
		logDecision(decision, grantId, caller, purpose, reads);
		return decision;
	}

	/**
	 * The same check for every version in the grant's scope, as a template query or export needs: the
	 * caller does not pick versions, the grant's immutable list is the request.
	 */
	public ConsentDecision checkWholeScope(Bytes32 grantId, EvmAddress caller, Purpose purpose, EvmAddress patient) {
		ConsentReads reads = chain.reads();
		ConsentDecision decision = decide(reads, grantId, caller, purpose, patient, null);
		logDecision(decision, grantId, caller, purpose, reads);
		return decision;
	}

	/**
	 * The research release check (FR-22…FR-24, TC-RES-001/002), with the funded request and the grant read at
	 * one block: the request exists, belongs to this researcher and the patient of its terms, is funded and
	 * unexpired ({@code now < expiresAt}), and was funded for the same scope as the terms; then the whole-scope
	 * check for a Research grant, whose scope commitment must equal the request's (R06).
	 */
	public ConsentDecision checkResearch(Bytes32 grantId, EvmAddress researcher, ResearchTerms terms) {
		ConsentReads reads = chain.reads();
		ChainTime now = reads.now();
		ConsentDecision decision;
		Optional<ResearchRequest> funded = reads.getRequest(terms.requestId());
		if (funded.isEmpty() || !funded.get().researcher().equals(researcher)) {
			decision = ConsentDecision.deny(DenyReason.REQUEST_NOT_FOUND, now);
		}
		else if (!funded.get().patient().equals(terms.patient())
				|| !funded.get().scopeCommitment().equals(terms.scopeCommitment())) {
			decision = ConsentDecision.deny(DenyReason.REQUEST_MISMATCH, now);
		}
		else if (funded.get().status() != RequestStatus.FUNDED || !now.isBefore(funded.get().expiresAt())) {
			decision = ConsentDecision.deny(DenyReason.REQUEST_NOT_FUNDED, now);
		}
		else {
			decision = decide(reads, grantId, researcher, Purpose.RESEARCH, terms.patient(), null);
			if (decision.allowed() && !decision.scope().commitment().equals(terms.scopeCommitment())) {
				decision = ConsentDecision.deny(DenyReason.REQUEST_MISMATCH, now);
			}
		}
		logDecision(decision, grantId, researcher, Purpose.RESEARCH, reads);
		return decision;
	}

	private static void logDecision(ConsentDecision decision, Bytes32 grantId, EvmAddress caller, Purpose purpose,
			ConsentReads reads) {
		if (decision.allowed()) {
			log.info("Consent ALLOW: grant {} for {} ({}), {} version(s) at block {}", grantId, caller, purpose,
					decision.versionIds().size(), reads.now().blockNumber());
		}
		else {
			log.info("Consent DENY {}: grant {} for {} ({}) at block {}", decision.reason(), grantId, caller, purpose,
					reads.now().blockNumber());
		}
	}

	/** {@code requested == null} means the grant's whole scope. */
	private ConsentDecision decide(ConsentReads reads, Bytes32 grantId, EvmAddress caller, Purpose purpose,
			EvmAddress patient, List<Bytes32> requested) {
		ChainTime now = reads.now();
		if (requested != null && (requested.isEmpty() || requested.stream().anyMatch(Objects::isNull)
				|| new HashSet<>(requested).size() != requested.size())) {
			return ConsentDecision.deny(DenyReason.INVALID_REQUEST, now);
		}
		if (grantId == null || grantId.isZero()) {
			return ConsentDecision.deny(DenyReason.GRANT_NOT_FOUND, now);
		}
		Optional<ConsentGrant> found = reads.getGrant(grantId);
		if (found.isEmpty()) {
			return ConsentDecision.deny(DenyReason.GRANT_NOT_FOUND, now);
		}
		ConsentGrant grant = found.get();
		if (caller == null || !grant.grantee().equals(caller)) {
			return ConsentDecision.deny(DenyReason.RECIPIENT_MISMATCH, now);
		}
		if (purpose == null || grant.purpose() != purpose) {
			return ConsentDecision.deny(DenyReason.PURPOSE_MISMATCH, now);
		}
		if (patient == null || !grant.owner().equals(patient)) {
			return ConsentDecision.deny(DenyReason.PATIENT_MISMATCH, now);
		}
		GrantStatus status = grant.statusAt(now.timestamp());
		if (status == GrantStatus.REVOKED) {
			return ConsentDecision.deny(DenyReason.REVOKED, now);
		}
		if (status != GrantStatus.ACTIVE) {
			return ConsentDecision.deny(DenyReason.EXPIRED, now);
		}

		Scope scope;
		try {
			Optional<Scope> stored = scopes.find(grant.scopeCommitment());
			if (stored.isEmpty()) {
				return ConsentDecision.deny(DenyReason.SCOPE_UNKNOWN, now);
			}
			scope = stored.get();
		}
		catch (IntegrityException ex) {
			log.warn("Scope manifest of grant {} failed verification: {}", grantId, ex.getMessage());
			return ConsentDecision.deny(DenyReason.SCOPE_INTEGRITY, now);
		}
		if (!scope.patient().equals(grant.owner())) {
			return ConsentDecision.deny(DenyReason.SCOPE_INTEGRITY, now);
		}
		if (!reads.isAccessAuthorized(grantId, caller, purpose, scope.commitment())) {
			return ConsentDecision.deny(DenyReason.NOT_AUTHORIZED_ON_CHAIN, now);
		}

		if (requested == null) {
			requested = scope.versionIds();
		}
		Set<Bytes32> inScope = new HashSet<>(scope.versionIds());
		for (Bytes32 versionId : requested) {
			if (!inScope.contains(versionId)) {
				return ConsentDecision.deny(DenyReason.VERSION_NOT_IN_SCOPE, now);
			}
		}
		for (Bytes32 versionId : requested) {
			DenyReason problem = versionProblem(reads, grant.owner(), versionId);
			if (problem != null) {
				return ConsentDecision.deny(problem, now);
			}
		}
		return ConsentDecision.allow(grant, scope, requested, now);
	}

	private DenyReason versionProblem(ConsentReads reads, EvmAddress owner, Bytes32 versionId) {
		Optional<StorageManifestEntry> entry = manifest.findByVersionId(versionId);
		if (entry.isEmpty() || !entry.get().owner().equals(owner)) {
			return DenyReason.VERSION_NOT_OWNED;
		}
		Optional<AnchoredVersion> anchored = reads.getVersion(versionId);
		if (anchored.isEmpty() || !anchored.get().ciphertextDigest().equals(entry.get().ciphertextDigest())) {
			return DenyReason.VERSION_UNREGISTERED;
		}
		if (!anchored.get().owner().equals(owner)) {
			return DenyReason.VERSION_NOT_OWNED;
		}
		if (anchored.get().retired()) {
			return DenyReason.VERSION_RETIRED;
		}
		return null;
	}
}
