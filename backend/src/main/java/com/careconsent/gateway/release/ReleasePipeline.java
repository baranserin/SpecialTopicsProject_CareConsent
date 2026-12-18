package com.careconsent.gateway.release;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.access.AccessRequestRepository;
import com.careconsent.gateway.access.ConsentDecision;
import com.careconsent.gateway.access.ConsentGuard;
import com.careconsent.gateway.access.DenyReason;
import com.careconsent.gateway.access.NoSuchRequestException;
import com.careconsent.gateway.access.ResearchTerms;
import com.careconsent.gateway.chain.ChainRevertException;
import com.careconsent.gateway.chain.ConfirmedTransaction;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.ReleaseAnchors;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.records.PatientDirectory;
import com.careconsent.gateway.release.ReleaseRecord.AnchorState;
import com.careconsent.gateway.release.ReleaseRecord.Delivery;
import com.careconsent.gateway.release.ReleaseRecord.Kind;
import com.careconsent.gateway.release.ReleaseRecord.Settlement;
import com.careconsent.gateway.semantic.HealthRecordImporter;
import com.careconsent.gateway.semantic.QueryService;
import com.careconsent.gateway.semantic.QueryService.QueryResult;
import com.careconsent.gateway.semantic.QueryService.QuerySource;
import com.careconsent.gateway.semantic.QueryTemplate;
import com.careconsent.gateway.semantic.QueryWindow;
import com.careconsent.gateway.storage.LoadedVersion;
import com.careconsent.gateway.storage.StoragePipeline;

import tools.jackson.databind.JsonNode;

/**
 * The release state machine of the proposal (FR-12, FR-17, FR-20, FR-26, NFR-13):
 *
 * <pre>
 * Requested → Checked → Prepared → Rechecked → ReceiptConfirmed → ResponseAttempted
 * </pre>
 *
 * <ol>
 * <li><b>Checked</b>: {@link ConsentGuard} over the grant's whole scope at one chain snapshot; a denial touches
 * no key and decrypts nothing.</li>
 * <li><b>Prepared</b>: every scoped version is fetched, verified against manifest and chain, and decrypted;
 * the template runs on a temporary dataset (clinical) or the approved fields are projected (research).</li>
 * <li><b>Rechecked</b>: the same consent check again at a fresh snapshot; a grant revoked meanwhile throws the
 * prepared answer away.</li>
 * <li><b>ReceiptConfirmed</b>: the private receipt is sealed and stored, and its SHA-256 commitment is anchored
 * with {@code recordRelease}, which re-validates the grant atomically on chain. Only a mined transaction lets
 * the release continue.</li>
 * <li><b>ResponseAttempted</b>: the caller sends the prepared body and reports whether the write completed;
 * the delivery status is {@code released} or {@code delivery-unconfirmed}. A research release is settled
 * only after a completed write (decision K4); otherwise settlement is withheld.</li>
 * </ol>
 * Every failure before the response throws, and the API answers {@code DENIED}, {@code UNAVAILABLE} or
 * {@code INTEGRITY_FAILURE} with no clinical content (fail closed).
 */
@Service
public class ReleasePipeline {

	private static final Logger log = LoggerFactory.getLogger(ReleasePipeline.class);

	/** Shown with every receipt and response: what an anchored receipt proves and what it does not. */
	public static final String RECEIPT_NOTICE = "A receipt records an authorised gateway release attempt. It does not "
			+ "prove that the data was delivered, that anyone viewed it, or that it was not shared further.";

	public enum Stage {
		REQUESTED, CHECKED, PREPARED, RECHECKED, RECEIPT_CONFIRMED, RESPONSE_ATTEMPTED
	}

	/** A release whose receipt is anchored and whose body may now be sent, once. */
	public record PreparedRelease(Bytes32 releaseId, Kind kind, Object body) {

		@Override
		public String toString() {
			return "PreparedRelease[" + releaseId + ", " + kind + "]";
		}
	}

	public record WindowView(String start, String end) {
	}

	/** Where the receipt of this release is anchored. */
	public record ReceiptRef(String receiptCommitment, long anchorBlock, String transactionHash) {
	}

	/** PROV-O terms: the release activity {@code prov:used} the decrypted versions; each row {@code prov:wasDerivedFrom} one. */
	public record Provenance(String activity, String type, List<String> used, List<String> wasDerivedFrom) {
	}

	/**
	 * Answer of a clinical template. {@code code} is {@code OK}, or {@code NO_MATCH} for an authorised run
	 * without matching rows, which is distinct from a denial (TC-QRY-002 Q08).
	 */
	public record QueryResponse(String code, String releaseId, String templateId, String grantId, String patient,
			WindowView window, List<String> columns, List<Map<String, String>> rows, Provenance provenance,
			ReceiptRef receipt, String notice) {
	}

	/** Answer of a research export: the approved projection only, settled after the response attempt. */
	public record ExportResponse(String code, String releaseId, String requestId, String grantId, String studyPurpose,
			List<String> fields, List<Map<String, Object>> records, Provenance provenance, ReceiptRef receipt,
			String settlement, String notice) {
	}

	/** Settlement state of one research release, as reconciled with the chain. */
	public record SettlementView(String releaseId, String requestId, String deliveryStatus, String settlement,
			String transactionHash) {
	}

	private final ConsentGuard guard;

	private final StoragePipeline storage;

	private final PatientDirectory patients;

	private final QueryService queries;

	private final AccessRequestRepository terms;

	private final ReleaseRepository releases;

	private final ReleaseAnchors anchors;

	private final KeyService keys;

	private final Clock clock;

	/** Test seam: runs between Prepared and Rechecked (revoke-before-final-check). */
	private volatile Runnable beforeRecheck = () -> {
	};

	/** Test seam: sees every stage transition in order. */
	private volatile Consumer<Stage> stages = stage -> {
	};

	@Autowired
	public ReleasePipeline(ConsentGuard guard, StoragePipeline storage, PatientDirectory patients, QueryService queries,
			AccessRequestRepository terms, ReleaseRepository releases, ReleaseAnchors anchors, KeyService keys) {
		this(guard, storage, patients, queries, terms, releases, anchors, keys, Clock.systemUTC());
	}

	ReleasePipeline(ConsentGuard guard, StoragePipeline storage, PatientDirectory patients, QueryService queries,
			AccessRequestRepository terms, ReleaseRepository releases, ReleaseAnchors anchors, KeyService keys,
			Clock clock) {
		this.guard = guard;
		this.storage = storage;
		this.patients = patients;
		this.queries = queries;
		this.terms = terms;
		this.releases = releases;
		this.anchors = anchors;
		this.keys = keys;
		this.clock = clock;
	}

	// --- clinical queries -------------------------------------------------------------------------

	/**
	 * Runs {@code template} for a clinician under a Treatment grant, up to an anchored receipt.
	 *
	 * @param windowEnd optional UTC day start (acceptance runs); otherwise the chain-time window (K2)
	 */
	public PreparedRelease prepareQuery(EvmAddress clinician, QueryTemplate template, Bytes32 grantId, EvmAddress patient,
			String windowEnd) {
		stage(Stage.REQUESTED);
		ConsentDecision first = allowed(guard.checkWholeScope(grantId, clinician, Purpose.TREATMENT, patient));
		stage(Stage.CHECKED);

		QueryWindow window = template.usesWindow() ? QueryWindow.resolve(windowEnd, first.decidedAt().timestamp()) : null;
		String patientId = patients.patientOf(patient)
				.orElseThrow(() -> new IntegrityException("granted versions have no patient binding"));
		List<QuerySource> sources = new ArrayList<>();
		for (Bytes32 versionId : first.versionIds()) {
			sources.add(new QuerySource(versionId, payload(versionId, patient).get("rdfTurtle").asString()));
		}
		QueryResult result = queries.run(template, patientId, window, sources);
		stage(Stage.PREPARED);

		beforeRecheck.run();
		ConsentDecision second = recheck(first,
				guard.check(grantId, clinician, Purpose.TREATMENT, patient, first.versionIds()));
		stage(Stage.RECHECKED);

		Bytes32 releaseId = OpaqueIds.newReleaseId();
		List<String> used = hex(result.used());
		ReleaseReceipt receipt = new ReleaseReceipt(ReleaseReceipt.FORMAT, releaseId.toHex(), "query", grantId.toHex(),
				anchors.gatewayAddress().value(), clinician.value(), patient.value(), Purpose.TREATMENT.code(),
				second.scope().commitment().toHex(), template.name(), null, List.of(),
				window == null ? null : window.start().toString(), window == null ? null : window.end().toString(), used,
				hex(new ArrayList<>(new LinkedHashSet<>(result.derivedFrom()))), result.rows().size(),
				second.decidedAt().timestamp(), second.decidedAt().blockNumber());
		ReceiptRef ref = anchor(receipt, Kind.QUERY, patient, clinician, grantId, Purpose.TREATMENT, null,
				second.scope().commitment());
		stage(Stage.RECEIPT_CONFIRMED);

		Provenance provenance = new Provenance("urn:careconsent:release:" + releaseId.toHex(), "cc:QueryActivity", used,
				hex(result.derivedFrom()));
		QueryResponse body = new QueryResponse(result.empty() ? "NO_MATCH" : "OK", releaseId.toHex(), template.name(),
				grantId.toHex(), patient.value(),
				window == null ? null : new WindowView(window.start().toString(), window.end().toString()), result.columns(),
				result.rows(), provenance, ref, RECEIPT_NOTICE);
		log.info("Release {} of template {} anchored with {} row(s)", releaseId, template, result.rows().size());
		return new PreparedRelease(releaseId, Kind.QUERY, body);
	}

	// --- research exports ------------------------------------------------------------------------

	/**
	 * Exports the approved projection of a funded research request under a separate Research grant, up to an
	 * anchored receipt. The optional {@code asked…} values must equal the fixed terms exactly (TC-RES-002).
	 */
	public PreparedRelease prepareResearchExport(EvmAddress researcher, Bytes32 requestId, Bytes32 grantId,
			String askedPurpose, List<String> askedFields, List<Bytes32> askedVersions) {
		stage(Stage.REQUESTED);
		ResearchTerms fixed = terms.findTerms(requestId).filter(t -> t.researcher().equals(researcher))
				.orElseThrow(() -> new ReleaseDeniedException(DenyReason.REQUEST_NOT_FOUND));
		if (askedPurpose != null && !askedPurpose.strip().equals(fixed.studyPurpose())) {
			throw new ReleaseDeniedException(DenyReason.TERMS_MISMATCH);
		}
		if (askedFields != null && !sameSet(askedFields, fixed.fields())) {
			throw new ReleaseDeniedException(DenyReason.TERMS_MISMATCH);
		}
		ConsentDecision first = allowed(guard.checkResearch(grantId, researcher, fixed));
		if (releases.researchGrantBoundToOtherRequest(grantId, requestId)) {
			throw new ReleaseDeniedException(DenyReason.GRANT_ALREADY_USED);
		}
		if (askedVersions != null && !sameSet(askedVersions, first.versionIds())) {
			throw new ReleaseDeniedException(DenyReason.TERMS_MISMATCH);
		}
		stage(Stage.CHECKED);

		List<Map<String, Object>> records = new ArrayList<>();
		for (Bytes32 versionId : first.versionIds()) {
			records.add(ResearchProjection.project(versionId, payload(versionId, fixed.patient()).get("fhirResource"),
					fixed.fields()));
		}
		stage(Stage.PREPARED);

		beforeRecheck.run();
		ConsentDecision second = recheck(first, guard.checkResearch(grantId, researcher, fixed));
		if (releases.researchGrantBoundToOtherRequest(grantId, requestId)) {
			throw new ReleaseDeniedException(DenyReason.GRANT_ALREADY_USED);
		}
		stage(Stage.RECHECKED);

		Bytes32 releaseId = OpaqueIds.newReleaseId();
		List<String> used = hex(first.versionIds());
		ReleaseReceipt receipt = new ReleaseReceipt(ReleaseReceipt.FORMAT, releaseId.toHex(), "research", grantId.toHex(),
				anchors.gatewayAddress().value(), researcher.value(), fixed.patient().value(), Purpose.RESEARCH.code(),
				second.scope().commitment().toHex(), null, requestId.toHex(), fixed.fields(), null, null, used, used,
				records.size(), second.decidedAt().timestamp(), second.decidedAt().blockNumber());
		ReceiptRef ref = anchor(receipt, Kind.RESEARCH, fixed.patient(), researcher, grantId, Purpose.RESEARCH, requestId,
				second.scope().commitment());
		stage(Stage.RECEIPT_CONFIRMED);

		Provenance provenance = new Provenance("urn:careconsent:release:" + releaseId.toHex(), "cc:ResearchExport", used,
				used);
		ExportResponse body = new ExportResponse("OK", releaseId.toHex(), requestId.toHex(), grantId.toHex(),
				fixed.studyPurpose(), fixed.fields(), records, provenance, ref, Settlement.PENDING.wireName(), RECEIPT_NOTICE);
		log.info("Research release {} for request {} anchored with {} record(s)", releaseId, requestId, records.size());
		return new PreparedRelease(releaseId, Kind.RESEARCH, body);
	}

	// --- after the response attempt ----------------------------------------------------------------

	/**
	 * Records how the response attempt ended and, for research, settles only after a completed write (K4).
	 * Never throws: the response has already been attempted, and every outcome is kept for reconciliation.
	 */
	public void responseAttempted(PreparedRelease release, boolean completed) {
		stage(Stage.RESPONSE_ATTEMPTED);
		Bytes32 releaseId = release.releaseId();
		try {
			releases.delivery(releaseId, completed ? Delivery.RELEASED : Delivery.DELIVERY_UNCONFIRMED);
			if (release.kind() != Kind.RESEARCH) {
				return;
			}
			if (!completed) {
				releases.settlement(releaseId, Settlement.WITHHELD, null);
				log.warn("Research release {} was interrupted; settlement withheld", releaseId);
				return;
			}
			ReleaseRecord record = releases.find(releaseId).orElseThrow();
			settle(record);
		}
		catch (RuntimeException ex) {
			log.warn("Could not record the outcome of release {} ({})", releaseId, ex.getClass().getSimpleName());
		}
	}

	/**
	 * Safe retry of a research settlement (TC-ERR-002): the chain is read first, so a release that is already
	 * settled is only recorded, never paid twice; an unconfirmed delivery or a release that was never anchored
	 * is not eligible.
	 */
	public SettlementView reconcileSettlement(EvmAddress researcher, Bytes32 releaseId) {
		ReleaseRecord record = releases.find(releaseId)
				.filter(r -> r.kind() == Kind.RESEARCH && r.grantee().equals(researcher))
				.orElseThrow(NoSuchRequestException::new);
		if (anchors.isReleaseSettled(releaseId)) {
			if (record.settlementState() != Settlement.SETTLED) {
				releases.settlement(releaseId, Settlement.SETTLED, null);
				log.info("Research release {} was already settled on chain; recorded without a new transaction", releaseId);
			}
			return settlementView(releases.find(releaseId).orElseThrow());
		}
		if (record.anchorState() != AnchorState.ANCHORED) {
			throw new ReleaseDeniedException("release was never anchored");
		}
		if (record.deliveryStatus() != Delivery.RELEASED) {
			throw new ReleaseDeniedException("delivery was not confirmed; settlement is withheld (K4)");
		}
		settle(record);
		return settlementView(releases.find(releaseId).orElseThrow());
	}

	public SettlementView settlementView(ReleaseRecord r) {
		return new SettlementView(r.releaseId().toHex(), r.requestId() == null ? null : r.requestId().toHex(),
				r.deliveryStatus() == null ? null : r.deliveryStatus().wireName(),
				r.settlementState() == null ? null : r.settlementState().wireName(),
				r.settlementTx() == null ? null : r.settlementTx().toHex());
	}

	// --- seams ----------------------------------------------------------------------------------------

	void setBeforeRecheck(Runnable seam) {
		this.beforeRecheck = seam == null ? () -> {
		} : seam;
	}

	void setStageListener(Consumer<Stage> listener) {
		this.stages = listener == null ? stage -> {
		} : listener;
	}

	// --- helpers --------------------------------------------------------------------------------------

	private void stage(Stage stage) {
		stages.accept(stage);
	}

	private static ConsentDecision allowed(ConsentDecision decision) {
		if (!decision.allowed()) {
			throw new ReleaseDeniedException(decision.reason());
		}
		return decision;
	}

	/** The final check must allow the very same versions under the very same scope as the first. */
	private static ConsentDecision recheck(ConsentDecision first, ConsentDecision second) {
		if (!second.allowed()) {
			log.info("Final consent check refused ({}); the prepared answer is discarded", second.reason());
			throw new ReleaseDeniedException(second.reason());
		}
		if (!second.scope().commitment().equals(first.scope().commitment())
				|| !second.versionIds().equals(first.versionIds())) {
			throw new ReleaseDeniedException("scope changed between the checks");
		}
		return second;
	}

	/** Loads, verifies and decrypts one scoped version and returns its D17 payload. */
	private JsonNode payload(Bytes32 versionId, EvmAddress patient) {
		LoadedVersion loaded = storage.load(versionId);
		if (!loaded.owner().equals(patient)) {
			throw new IntegrityException("a scoped version is stored for another owner");
		}
		return HealthRecordImporter.readPayload(loaded.plaintext());
	}

	/** Seals and stores the receipt, then anchors its commitment; only a mined transaction returns. */
	private ReceiptRef anchor(ReleaseReceipt receipt, Kind kind, EvmAddress patient, EvmAddress grantee, Bytes32 grantId,
			Purpose purpose, Bytes32 requestId, Bytes32 scopeCommitment) {
		Bytes32 releaseId = Bytes32.fromHex(receipt.releaseId());
		ReleaseReceipt.Sealed sealed = receipt.seal(keys);
		releases.insert(new ReleaseRecord(releaseId, kind, patient, grantee, grantId, purpose.code(), requestId,
				sealed.encrypted(), sealed.commitment(), AnchorState.PENDING, null, null, null,
				kind == Kind.RESEARCH ? Settlement.PENDING : null, null, Instant.now(clock)));
		ConfirmedTransaction tx;
		try {
			tx = anchors.recordRelease(releaseId, grantId, grantee, purpose, scopeCommitment, sealed.commitment());
		}
		catch (ChainRevertException ex) {
			anchorFailed(releaseId, kind, AnchorState.REJECTED);
			throw ex;
		}
		catch (RuntimeException ex) {
			anchorFailed(releaseId, kind, AnchorState.UNCONFIRMED);
			throw ex;
		}
		releases.anchored(releaseId, tx.blockNumber(), tx.transactionHash());
		return new ReceiptRef(sealed.commitment().toHex(), tx.blockNumber(),
				tx.transactionHash() == null ? null : tx.transactionHash().toHex());
	}

	private void anchorFailed(Bytes32 releaseId, Kind kind, AnchorState state) {
		releases.anchorFailed(releaseId, state);
		if (kind == Kind.RESEARCH) {
			releases.settlement(releaseId, Settlement.WITHHELD, null);
		}
		log.warn("Receipt of release {} not anchored ({}); nothing was sent", releaseId, state);
	}

	private void settle(ReleaseRecord record) {
		Bytes32 releaseId = record.releaseId();
		try {
			ConfirmedTransaction tx = anchors.settleResearch(record.requestId(), releaseId);
			releases.settlement(releaseId, Settlement.SETTLED, tx.transactionHash());
		}
		catch (ChainRevertException ex) {
			releases.settlement(releaseId, Settlement.FAILED, null);
			log.warn("Settlement of release {} refused by the contract ({})", releaseId, ex.errorName());
		}
		catch (RuntimeException ex) {
			releases.settlement(releaseId, Settlement.UNCERTAIN, null);
			log.warn("Settlement of release {} not confirmed ({}); reconcile before retrying", releaseId,
					ex.getClass().getSimpleName());
		}
	}

	private static <T> boolean sameSet(List<T> a, List<T> b) {
		return a.size() == b.size() && new HashSet<>(a).equals(new HashSet<>(b));
	}

	private static List<String> hex(List<Bytes32> ids) {
		return ids.stream().map(Bytes32::toHex).toList();
	}
}
