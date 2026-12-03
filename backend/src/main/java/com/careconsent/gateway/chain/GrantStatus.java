package com.careconsent.gateway.chain;

/**
 * {@code IConsentManager.GrantStatus} ({@code uint8}), in Solidity declaration order. {@code Pending}
 * and {@code Refused} are off-chain access-request states and do not appear here.
 */
public enum GrantStatus {

	NOT_FOUND,

	/** Exists, not revoked, and {@code now < expiresAt}. */
	ACTIVE,

	/** Exists, not revoked, and {@code now >= expiresAt}. */
	EXPIRED,

	/** Revoked by the patient; takes precedence over expiry. */
	REVOKED;

	public static GrantStatus fromCode(int code) {
		GrantStatus[] all = values();
		if (code < 0 || code >= all.length) {
			throw new IllegalArgumentException("unknown GrantStatus " + code);
		}
		return all[code];
	}
}
