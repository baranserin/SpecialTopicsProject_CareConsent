package com.careconsent.gateway.access;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.careconsent.gateway.auth.WalletSession;
import com.careconsent.gateway.ids.Bytes32;

/**
 * {@code POST /api/scopes}: the patient fixes the exact version list of a grant before signing
 * {@code grantAccess} with the returned {@code scopeCommitment} (FR-11). The patient is always the
 * signed-in wallet.
 */
@RestController
@RequestMapping("/api/scopes")
@PreAuthorize("hasRole('PATIENT')")
public class ScopeController {

	private final ScopeManifest scopes;

	public ScopeController(ScopeManifest scopes) {
		this.scopes = scopes;
	}

	public record ScopeRequest(List<String> versionIds) {
	}

	/** {@code versionIds} sorted as committed; the same list the wallet's commitment is computed over. */
	public record ScopeResponse(String scopeCommitment, String patient, List<String> versionIds) {

		static ScopeResponse of(Scope scope) {
			return new ScopeResponse(scope.commitment().toHex(), scope.patient().value(),
					scope.versionIds().stream().map(Bytes32::toHex).toList());
		}
	}

	@PostMapping
	public ScopeResponse register(@AuthenticationPrincipal WalletSession session, @RequestBody ScopeRequest body) {
		List<Bytes32> versionIds = WireIds.bytes32List("versionIds", body == null ? null : body.versionIds());
		return ScopeResponse.of(scopes.register(session.address(), versionIds));
	}
}
