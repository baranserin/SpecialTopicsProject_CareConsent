package com.careconsent.gateway.access;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.careconsent.gateway.access.AccessRequestService.RequestView;
import com.careconsent.gateway.auth.WalletSession;

/**
 * Access request endpoints (FR-10, FR-14). Callers are always the signed-in wallet; a patient, clinician
 * or researcher only ever sees requests they are party to. No endpoint here returns a health field.
 */
@RestController
@RequestMapping("/api")
public class AccessRequestController {

	private final AccessRequestService requests;

	public AccessRequestController(AccessRequestService requests) {
		this.requests = requests;
	}

	/** Body of a clinician's treatment request; {@code purpose} may be omitted or {@code "treatment"}. */
	public record CreateRequest(String patient, String purpose, List<String> versionIds, Integer requestedDays) {
	}

	public record ApproveRequest(String grantId) {
	}

	public record TermsRequest(String studyPurpose, List<String> fields, List<String> versionIds) {
	}

	@PostMapping("/access-requests")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasRole('CLINICIAN')")
	public RequestView create(@AuthenticationPrincipal WalletSession session, @RequestBody CreateRequest body) {
		if (body == null) {
			throw new com.careconsent.gateway.api.ValidationFailedException("request body is required");
		}
		return requests.create(session.address(), WireIds.address("patient", body.patient()), body.purpose(),
				WireIds.bytes32List("versionIds", body.versionIds()), body.requestedDays());
	}

	@GetMapping("/access-requests")
	@PreAuthorize("isAuthenticated()")
	public List<RequestView> list(@AuthenticationPrincipal WalletSession session) {
		return requests.list(session);
	}

	@PostMapping("/access-requests/{requestId}/refuse")
	@PreAuthorize("hasRole('PATIENT')")
	public RequestView refuse(@AuthenticationPrincipal WalletSession session, @PathVariable String requestId) {
		return requests.refuse(session.address(), WireIds.bytes32("requestId", requestId));
	}

	/** After the patient's {@code grantAccess} is confirmed: links the grant to the request. */
	@PostMapping("/access-requests/{requestId}/grant")
	@PreAuthorize("hasRole('PATIENT')")
	public RequestView approve(@AuthenticationPrincipal WalletSession session, @PathVariable String requestId,
			@RequestBody ApproveRequest body) {
		return requests.approve(session.address(), WireIds.bytes32("requestId", requestId),
				WireIds.bytes32("grantId", body == null ? null : body.grantId()));
	}

	@PostMapping("/research-requests/{requestId}/terms")
	@PreAuthorize("hasRole('RESEARCHER')")
	public RequestView attachTerms(@AuthenticationPrincipal WalletSession session, @PathVariable String requestId,
			@RequestBody TermsRequest body) {
		if (body == null) {
			throw new com.careconsent.gateway.api.ValidationFailedException("request body is required");
		}
		return requests.attachTerms(session.address(), WireIds.bytes32("requestId", requestId), body.studyPurpose(),
				body.fields(), WireIds.bytes32List("versionIds", body.versionIds()));
	}
}
