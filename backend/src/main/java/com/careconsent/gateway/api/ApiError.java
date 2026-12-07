package com.careconsent.gateway.api;

/**
 * Error body of every failed API call: a stable machine-readable {@code code} from decision D14 and a
 * short human-readable message. Messages are written by the gateway and never carry stored content,
 * identifiers of other users, CIDs or exception details.
 */
public record ApiError(String code, String message) {

	public static final String VALIDATION_FAILED = "VALIDATION_FAILED";

	public static final String INTEGRITY_FAILURE = "INTEGRITY_FAILURE";

	public static final String UNAVAILABLE = "UNAVAILABLE";

	public static final String DENIED = "DENIED";

	public static final String UNAUTHENTICATED = "UNAUTHENTICATED";
}
