package com.careconsent.gateway.auth;

import java.util.Locale;

/**
 * The three signed-in roles of FR-01. The wire name ({@code patient}, …) matches {@code Role} in
 * {@code frontend/src/wallet/wallet.ts}; the Spring Security authority is {@code ROLE_PATIENT}, …, so
 * endpoints use {@code @PreAuthorize("hasRole('PATIENT')")}.
 */
public enum Role {

	PATIENT, CLINICIAN, RESEARCHER;

	public String wireName() {
		return name().toLowerCase(Locale.ROOT);
	}

	public String authority() {
		return "ROLE_" + name();
	}
}
