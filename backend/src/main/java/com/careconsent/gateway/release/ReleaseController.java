package com.careconsent.gateway.release;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.auth.WalletSession;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.release.ReleasePipeline.PreparedRelease;
import com.careconsent.gateway.release.ReleasePipeline.SettlementView;
import com.careconsent.gateway.release.ReceiptService.ReceiptView;
import com.careconsent.gateway.semantic.QueryTemplate;
import com.careconsent.gateway.semantic.QueryWindow;

import jakarta.servlet.http.HttpServletResponse;

/**
 * The release endpoints (UC-08…UC-13; FR-16…FR-27):
 * <ul>
 * <li>{@code POST /api/queries/{templateId}} — clinician runs T1…T5 under a Treatment grant;</li>
 * <li>{@code POST /api/research/exports} — researcher exports the approved projection of a funded request;</li>
 * <li>{@code POST /api/research/exports/{releaseId}/settlement} — researcher reconciles a settlement;</li>
 * <li>{@code GET /api/receipts} — patient reads their receipts with the on-chain verification.</li>
 * </ul>
 * Request bodies are checked field by field before anything else runs: only the named parameters are
 * accepted, so SPARQL text, an update or a {@code SERVICE} clause can never reach Jena (TC-QRY-002).
 */
@RestController
public class ReleaseController {

	static final Set<String> QUERY_FIELDS = Set.of("grantId", "patient", "windowEnd");

	static final Set<String> EXPORT_FIELDS = Set.of("requestId", "grantId", "studyPurpose", "fields", "versionIds");

	private final ReleasePipeline pipeline;

	private final ResponseTransmitter transmitter;

	private final ReceiptService receipts;

	public ReleaseController(ReleasePipeline pipeline, ResponseTransmitter transmitter, ReceiptService receipts) {
		this.pipeline = pipeline;
		this.transmitter = transmitter;
		this.receipts = receipts;
	}

	/** Body: {@code {grantId, patient, windowEnd?}}; the answer is sent only after its receipt is anchored. */
	@PostMapping("/api/queries/{templateId}")
	@PreAuthorize("hasRole('CLINICIAN')")
	public void query(@AuthenticationPrincipal WalletSession session, @PathVariable String templateId,
			@RequestBody Map<String, Object> body, HttpServletResponse response) {
		QueryTemplate template = QueryTemplate.byId(templateId).orElseThrow(() -> new ValidationFailedException(
				"unknown template; use one of T1, T2, T3, T4, T5"));
		onlyFields(body, QUERY_FIELDS, "a query takes only grantId, patient and windowEnd; SPARQL text is never accepted");
		Bytes32 grantId = bytes32("grantId", string(body, "grantId", true));
		EvmAddress patient = address("patient", string(body, "patient", true));
		String windowEnd = string(body, "windowEnd", false);
		if (windowEnd != null) {
			if (!template.usesWindow()) {
				throw new ValidationFailedException(template + " has no evaluation window");
			}
			QueryWindow.parseDayStart("windowEnd", windowEnd);
		}
		send(pipeline.prepareQuery(session.address(), template, grantId, patient, windowEnd), response);
	}

	/** Body: {@code {requestId, grantId, studyPurpose?, fields?, versionIds?}}; optional values must equal the fixed terms. */
	@PostMapping("/api/research/exports")
	@PreAuthorize("hasRole('RESEARCHER')")
	public void export(@AuthenticationPrincipal WalletSession session, @RequestBody Map<String, Object> body,
			HttpServletResponse response) {
		onlyFields(body, EXPORT_FIELDS, "an export takes only requestId, grantId, studyPurpose, fields and versionIds");
		Bytes32 requestId = bytes32("requestId", string(body, "requestId", true));
		Bytes32 grantId = bytes32("grantId", string(body, "grantId", true));
		String purpose = string(body, "studyPurpose", false);
		List<String> fields = strings(body, "fields");
		List<String> versions = strings(body, "versionIds");
		List<Bytes32> versionIds = versions == null ? null : versions.stream().map(v -> bytes32("versionIds", v)).toList();
		send(pipeline.prepareResearchExport(session.address(), requestId, grantId, purpose, fields, versionIds), response);
	}

	@PostMapping("/api/research/exports/{releaseId}/settlement")
	@PreAuthorize("hasRole('RESEARCHER')")
	public SettlementView settle(@AuthenticationPrincipal WalletSession session, @PathVariable String releaseId) {
		return pipeline.reconcileSettlement(session.address(), bytes32("releaseId", releaseId));
	}

	@GetMapping("/api/receipts")
	@PreAuthorize("hasRole('PATIENT')")
	public List<ReceiptView> receipts(@AuthenticationPrincipal WalletSession session) {
		return receipts.list(session.address());
	}

	private void send(PreparedRelease release, HttpServletResponse response) {
		boolean completed = transmitter.send(response, release.body());
		pipeline.responseAttempted(release, completed);
	}

	private static void onlyFields(Map<String, Object> body, Set<String> allowed, String message) {
		if (body == null) {
			throw new ValidationFailedException("request body is required");
		}
		Set<String> unknown = new TreeSet<>(body.keySet());
		unknown.removeAll(allowed);
		if (!unknown.isEmpty()) {
			throw new ValidationFailedException(message);
		}
	}

	private static String string(Map<String, Object> body, String field, boolean required) {
		Object value = body.get(field);
		if (value == null) {
			if (required) {
				throw new ValidationFailedException(field + " is required");
			}
			return null;
		}
		if (!(value instanceof String text)) {
			throw new ValidationFailedException(field + " must be a string");
		}
		return text;
	}

	private static List<String> strings(Map<String, Object> body, String field) {
		Object value = body.get(field);
		if (value == null) {
			return null;
		}
		if (!(value instanceof List<?> list) || list.isEmpty() || list.size() > 256
				|| list.stream().anyMatch(v -> !(v instanceof String))) {
			throw new ValidationFailedException(field + " must be a non-empty list of strings");
		}
		List<String> out = new ArrayList<>();
		list.forEach(v -> out.add((String) v));
		return out;
	}

	private static Bytes32 bytes32(String field, String value) {
		try {
			return Bytes32.fromHex(value).requireNonZero();
		}
		catch (IllegalArgumentException | NullPointerException ex) {
			throw new ValidationFailedException(field + " must be 0x followed by 64 hex digits, not zero");
		}
	}

	private static EvmAddress address(String field, String value) {
		try {
			return EvmAddress.of(value);
		}
		catch (IllegalArgumentException | NullPointerException ex) {
			throw new ValidationFailedException(field + " must be a 0x-prefixed, non-zero account address");
		}
	}
}
