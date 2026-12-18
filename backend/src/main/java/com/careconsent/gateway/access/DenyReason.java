package com.careconsent.gateway.access;

/**
 * Why {@link ConsentGuard} refused. Logged and used by tests; clients only ever see {@code DENIED}, so a
 * caller cannot learn which part of someone else's grant it got wrong.
 */
public enum DenyReason {

	/** The request is malformed: no versions, or the same version twice. */
	INVALID_REQUEST,

	/** No grant id, or no grant with this id on chain (C08). */
	GRANT_NOT_FOUND,

	/** The caller is not the grantee (C09). */
	RECIPIENT_MISMATCH,

	/** The grant was given for another purpose, e.g. Treatment used for Research (C10, R05). */
	PURPOSE_MISMATCH,

	/** The grant belongs to another patient than the one asked about (C11). */
	PATIENT_MISMATCH,

	/** The patient revoked the grant (C18, C19). Revocation wins over expiry, as on chain. */
	REVOKED,

	/** Chain time has reached {@code expiresAt} (C16, C17). */
	EXPIRED,

	/** The gateway holds no scope manifest for the grant's commitment. */
	SCOPE_UNKNOWN,

	/** The stored scope list no longer hashes to the on-chain commitment (C14). */
	SCOPE_INTEGRITY,

	/** {@code ConsentManager.isAccessAuthorized} said no although every local check passed (C13). */
	NOT_AUTHORIZED_ON_CHAIN,

	/** A requested version is not in the grant's immutable list (C12, C21, a later correction). */
	VERSION_NOT_IN_SCOPE,

	/** A version in the scope is not stored for, or not registered by, the granting patient. */
	VERSION_NOT_OWNED,

	/** A version in the scope is no longer registered with the stored digest. */
	VERSION_UNREGISTERED,

	/** A version in the scope was retired after the grant (FR-15, K6). */
	VERSION_RETIRED,

	/** No funded research request with this id for this researcher (research release). */
	REQUEST_NOT_FOUND,

	/** The request was refused, settled, refunded or has reached its expiry ({@code now >= expiresAt}; R03, R04a). */
	REQUEST_NOT_FUNDED,

	/** The request, its stored terms and the Research grant do not name the same patient and scope (R06). */
	REQUEST_MISMATCH,

	/** The export asked for another study purpose, other fields or other versions than the fixed terms (TC-RES-002). */
	TERMS_MISMATCH,

	/** The Research grant has already been used for another research request (S9 per-request binding). */
	GRANT_ALREADY_USED
}
