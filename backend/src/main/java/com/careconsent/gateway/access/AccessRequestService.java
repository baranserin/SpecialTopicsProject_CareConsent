package com.careconsent.gateway.access;

import java.math.BigInteger;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.auth.RoleDirectory;
import com.careconsent.gateway.auth.WalletSession;
import com.careconsent.gateway.chain.ConsentChain;
import com.careconsent.gateway.chain.ConsentGrant;
import com.careconsent.gateway.chain.ConsentReads;
import com.careconsent.gateway.chain.GrantStatus;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.chain.ResearchRequest;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.ids.OpaqueIds;

/**
 * Access requests (FR-10, FR-14, S3, S5, S9). Two kinds live differently:
 * <ul>
 * <li><b>Treatment</b> requests are off-chain. A clinician asks a patient for versions; the patient
 * refuses, or approves by signing {@code grantAccess} in the wallet and linking the grant here. The gateway
 * links a grant only if it is the patient's active Treatment grant to that clinician over a registered
 * scope that is a subset of what was asked for (the patient may remove versions, never add).</li>
 * <li><b>Research</b> requests live on chain: the researcher funds and the patient refuses with their own
 * wallets. The gateway only stores the request's terms (study purpose, approved fields), bound to the
 * {@code requestId} and the funded scope commitment, immutable once written (decision K3).</li>
 * </ul>
 * Listings show opaque ids, states and terms only. No health field is ever part of a request (FR-14):
 * data leaves the gateway only through the release path after {@link ConsentGuard}.
 */
@Service
public class AccessRequestService {

	private static final Logger log = LoggerFactory.getLogger(AccessRequestService.class);

	public static final int MAX_REQUESTED_DAYS = 365;

	public static final int MAX_FIELDS = 20;

	/**
	 * FHIR elements a research projection may name. Direct identifiers ({@code subject}, {@code patient},
	 * {@code identifier}, names, free text and notes) are not on the list and so can never be approved.
	 */
	public static final Set<String> RESEARCH_FIELDS = Set.of("medicationCodeableConcept", "effectivePeriod", "status",
			"code", "category", "clinicalStatus", "verificationStatus", "onsetDateTime", "abatementDateTime",
			"effectiveDateTime", "valueQuantity", "interpretation", "criticality");

	private static final Pattern CONTROL = Pattern.compile("\\p{Cntrl}");

	private final AccessRequestRepository repository;

	private final ScopeManifest scopes;

	private final ConsentChain chain;

	private final RoleDirectory roles;

	private final Clock clock;

	@Autowired
	public AccessRequestService(AccessRequestRepository repository, ScopeManifest scopes, ConsentChain chain,
			RoleDirectory roles) {
		this(repository, scopes, chain, roles, Clock.systemUTC());
	}

	AccessRequestService(AccessRequestRepository repository, ScopeManifest scopes, ConsentChain chain, RoleDirectory roles,
			Clock clock) {
		this.repository = repository;
		this.scopes = scopes;
		this.chain = chain;
		this.roles = roles;
		this.clock = clock;
	}

	/**
	 * One request as the frontend's {@code AccessRequestItem} shows it, plus its status. {@code purpose} is
	 * the on-chain code (1 treatment, 2 research). Research-only fields are {@code null} for treatment.
	 *
	 * @param status treatment: {@code pending | refused | active | expired | revoked};
	 *        research: {@code funded | refused | settled | refunded | expired}
	 */
	public record RequestView(String requestId, String kind, String requester, String requesterLabel, String patient,
			int purpose, List<String> versionIds, long requestedAt, Integer requestedDays, String status, String grantId,
			String scopeCommitment, String studyPurpose, List<String> fields, Long expiresAt, String fee) {
	}

	// --- treatment requests -------------------------------------------------------------------------

	public RequestView create(EvmAddress clinician, EvmAddress patient, String purpose, List<Bytes32> versionIds,
			Integer requestedDays) {
		if (purpose != null && !purpose.isBlank() && !"treatment".equals(purpose.trim().toLowerCase(Locale.ROOT))
				&& !"1".equals(purpose.trim())) {
			throw new ValidationFailedException("only treatment requests are made here; a research request is funded on "
					+ "chain and its terms are attached at /api/research-requests/{requestId}/terms");
		}
		if (patient.equals(clinician) || roles.roleOf(patient).filter(r -> r == Role.PATIENT).isEmpty()) {
			throw new ValidationFailedException("patient must be a patient account on this gateway");
		}
		List<Bytes32> sorted = ScopeCommitment.sortedVersionIds(versionIds);
		if (sorted.size() > ScopeManifest.MAX_VERSIONS) {
			throw new ValidationFailedException("a request may name at most " + ScopeManifest.MAX_VERSIONS + " versions");
		}
		if (requestedDays == null || requestedDays < 1 || requestedDays > MAX_REQUESTED_DAYS) {
			throw new ValidationFailedException("requestedDays must be between 1 and " + MAX_REQUESTED_DAYS);
		}
		AccessRequest request = new AccessRequest(OpaqueIds.newAccessRequestId(), clinician, patient, sorted, requestedDays,
				Instant.now(clock), AccessRequest.State.PENDING, null, null);
		repository.insert(request);
		log.info("Access request {} from {} to {} for {} version(s)", request.requestId(), clinician, patient, sorted.size());
		return treatmentView(request, null);
	}

	/** The named patient refuses a pending treatment request. Research refusals are signed on chain instead. */
	public RequestView refuse(EvmAddress patient, Bytes32 requestId) {
		AccessRequest request = ownPending(patient, requestId);
		if (!repository.decide(requestId, AccessRequest.State.REFUSED, null, Instant.now(clock))) {
			throw notPending();
		}
		log.info("Access request {} refused by {}", requestId, patient);
		return treatmentView(repository.find(requestId).orElse(request), null);
	}

	/**
	 * Links the patient's confirmed grant to a pending request, which then shows the grant's on-chain status.
	 *
	 * @throws ValidationFailedException if the grant is not this patient's active Treatment grant to the
	 *         requesting clinician over a registered scope within the requested versions
	 */
	public RequestView approve(EvmAddress patient, Bytes32 requestId, Bytes32 grantId) {
		AccessRequest request = ownPending(patient, requestId);
		ConsentReads reads = chain.reads();
		ConsentGrant grant = reads.getGrant(grantId)
				.orElseThrow(() -> new ValidationFailedException("no confirmed grant with this grantId on chain"));
		if (!grant.owner().equals(patient) || !grant.grantee().equals(request.clinician())
				|| grant.purpose() != Purpose.TREATMENT) {
			throw new ValidationFailedException("the grant must be your Treatment grant to the requesting clinician");
		}
		if (grant.statusAt(reads.now().timestamp()) != GrantStatus.ACTIVE) {
			throw new ValidationFailedException("the grant is no longer active");
		}
		Scope scope;
		try {
			scope = scopes.find(grant.scopeCommitment()).orElseThrow(
					() -> new ValidationFailedException("register the grant's version list at /api/scopes before linking it"));
		}
		catch (IntegrityException ex) {
			throw new ValidationFailedException("the grant's stored version list failed verification");
		}
		if (!request.versionIds().containsAll(scope.versionIds())) {
			throw new ValidationFailedException("a grant may remove requested versions but not add others");
		}
		if (repository.grantLinked(grantId)) {
			throw new ValidationFailedException("this grant is already linked to another request");
		}
		try {
			if (!repository.decide(requestId, AccessRequest.State.APPROVED, grantId, Instant.now(clock))) {
				throw notPending();
			}
		}
		catch (DuplicateKeyException ex) {
			throw new ValidationFailedException("this grant is already linked to another request");
		}
		log.info("Access request {} approved by {} with grant {}", requestId, patient, grantId);
		return treatmentView(repository.find(requestId).orElseThrow(), grant.statusAt(reads.now().timestamp()));
	}

	// --- research terms ---------------------------------------------------------------------------------

	/**
	 * Fixes the terms of the caller's funded research request. The versions must be exactly the funded
	 * scope ({@code scopeCommitment(patient, versionIds)} equals the commitment on chain) and are registered
	 * as that scope's manifest. Sending the same terms again is a no-op; different terms are refused.
	 */
	public RequestView attachTerms(EvmAddress researcher, Bytes32 requestId, String studyPurpose, List<String> fields,
			List<Bytes32> versionIds) {
		String purpose = studyPurpose(studyPurpose);
		List<String> approved = fields(fields);
		ConsentReads reads = chain.reads();
		ResearchRequest funded = reads.getRequest(requestId).filter(r -> r.researcher().equals(researcher))
				.orElseThrow(NoSuchRequestException::new);
		if (funded.status() != RequestStatus.FUNDED) {
			throw new ValidationFailedException("terms can only be attached to a funded, unexpired request");
		}
		if (!ScopeCommitment.compute(funded.patient(), versionIds).equals(funded.scopeCommitment())) {
			throw new ValidationFailedException("versionIds do not match the scope commitment the request was funded with");
		}
		ResearchTerms terms = new ResearchTerms(requestId, researcher, funded.patient(), funded.scopeCommitment(), purpose,
				approved, Instant.now(clock));
		Optional<ResearchTerms> existing = repository.findTerms(requestId);
		if (existing.isEmpty()) {
			scopes.register(funded.patient(), versionIds);
			try {
				if (repository.insertTerms(terms)) {
					log.info("Research terms fixed for request {} ({} field(s))", requestId, approved.size());
				}
			}
			catch (DuplicateKeyException ex) {
				// written concurrently; compared below like any existing terms
			}
			existing = repository.findTerms(requestId);
		}
		if (!existing.orElseThrow().sameTermsAs(terms)) {
			throw new TermsAlreadyFixedException();
		}
		return researchView(existing.get(), funded, scopes.find(funded.scopeCommitment()).orElseThrow());
	}

	// --- listing ------------------------------------------------------------------------------------------

	/** The caller's requests: addressed to a patient, made by a clinician, or made by a researcher. */
	public List<RequestView> list(WalletSession session) {
		EvmAddress me = session.address();
		List<AccessRequest> treatment = switch (session.role()) {
			case PATIENT -> repository.findByPatient(me);
			case CLINICIAN -> repository.findByClinician(me);
			case RESEARCHER -> List.of();
		};
		List<ResearchTerms> research = switch (session.role()) {
			case PATIENT -> repository.findTermsByPatient(me);
			case RESEARCHER -> repository.findTermsByResearcher(me);
			case CLINICIAN -> List.of();
		};
		boolean needsChain = !research.isEmpty() || treatment.stream().anyMatch(r -> r.grantId() != null);
		Supplier<ConsentReads> reads = memo(needsChain ? chain::reads : () -> null);

		List<RequestView> out = new ArrayList<>();
		for (AccessRequest r : treatment) {
			GrantStatus status = null;
			if (r.grantId() != null) {
				ConsentReads at = reads.get();
				status = at.getGrant(r.grantId()).map(g -> g.statusAt(at.now().timestamp())).orElse(GrantStatus.NOT_FOUND);
			}
			out.add(treatmentView(r, status));
		}
		for (ResearchTerms t : research) {
			Optional<ResearchRequest> funded = reads.get().getRequest(t.requestId());
			Scope scope = scopes.find(t.scopeCommitment()).orElseThrow(
					() -> new IntegrityException("research terms without their scope manifest"));
			out.add(researchView(t, funded.orElse(null), scope));
		}
		return out;
	}

	// --- helpers ----------------------------------------------------------------------------------------

	private AccessRequest ownPending(EvmAddress patient, Bytes32 requestId) {
		AccessRequest request = repository.find(requestId).filter(r -> r.patient().equals(patient))
				.orElseThrow(NoSuchRequestException::new);
		if (request.state() != AccessRequest.State.PENDING) {
			throw notPending();
		}
		return request;
	}

	private static ValidationFailedException notPending() {
		return new ValidationFailedException("the request is no longer pending");
	}

	private static String studyPurpose(String value) {
		String trimmed = value == null ? "" : value.strip();
		if (trimmed.length() < 8 || trimmed.length() > 500 || CONTROL.matcher(trimmed).find()) {
			throw new ValidationFailedException("studyPurpose must be 8 to 500 characters of plain text");
		}
		return trimmed;
	}

	private static List<String> fields(List<String> values) {
		if (values == null || values.isEmpty() || values.size() > MAX_FIELDS) {
			throw new ValidationFailedException("fields must name 1 to " + MAX_FIELDS + " approved elements");
		}
		Set<String> unique = new LinkedHashSet<>();
		for (String field : values) {
			if (field == null || !RESEARCH_FIELDS.contains(field)) {
				throw new ValidationFailedException("field '" + (field == null ? "" : field.strip())
						+ "' may not be released for research; allowed: " + String.join(", ", RESEARCH_FIELDS.stream().sorted().toList()));
			}
			if (!unique.add(field)) {
				throw new ValidationFailedException("fields must not name the same element twice");
			}
		}
		return unique.stream().sorted().toList();
	}

	private static RequestView treatmentView(AccessRequest r, GrantStatus grantStatus) {
		String status = switch (r.state()) {
			case PENDING -> "pending";
			case REFUSED -> "refused";
			case APPROVED -> grantStatus == null || grantStatus == GrantStatus.NOT_FOUND ? "pending"
					: grantStatus.name().toLowerCase(Locale.ROOT);
		};
		return new RequestView(r.requestId().toHex(), "treatment", r.clinician().value(), label("Clinician", r.clinician()),
				r.patient().value(), Purpose.TREATMENT.code(), r.versionIds().stream().map(Bytes32::toHex).toList(),
				r.requestedAt().getEpochSecond(), r.requestedDays(), status, r.grantId() == null ? null : r.grantId().toHex(),
				null, null, null, null, null);
	}

	private static RequestView researchView(ResearchTerms t, ResearchRequest funded, Scope scope) {
		String status = funded == null ? "not-found" : funded.status().name().toLowerCase(Locale.ROOT).replace('_', '-');
		Long expiresAt = funded == null ? null : funded.expiresAt();
		BigInteger fee = funded == null ? null : funded.fee();
		long requestedAt = funded == null ? t.createdAt().getEpochSecond() : funded.fundedAt();
		return new RequestView(t.requestId().toHex(), "research", t.researcher().value(), label("Researcher", t.researcher()),
				t.patient().value(), Purpose.RESEARCH.code(), scope.versionIds().stream().map(Bytes32::toHex).toList(),
				requestedAt, null, status, null, t.scopeCommitment().toHex(), t.studyPurpose(), t.fields(), expiresAt,
				fee == null ? null : fee.toString());
	}

	private static String label(String role, EvmAddress address) {
		String a = address.value();
		return role + " " + a.substring(0, 6) + "…" + a.substring(a.length() - 4);
	}

	private static <T> Supplier<T> memo(Supplier<T> supplier) {
		return new Supplier<>() {

			private T value;

			private boolean done;

			@Override
			public T get() {
				if (!done) {
					value = supplier.get();
					done = true;
				}
				return value;
			}
		};
	}
}
