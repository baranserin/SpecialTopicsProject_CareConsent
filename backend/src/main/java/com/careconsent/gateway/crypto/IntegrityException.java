package com.careconsent.gateway.crypto;

/**
 * Stored bytes failed an integrity check: a malformed envelope, a failed GCM authentication
 * (tampered ciphertext, tag, nonce or AAD, or the wrong key), or a digest mismatch.
 *
 * <p>Maps to {@code INTEGRITY_FAILURE} (409). The caller must fail closed: no plaintext, not even a
 * partial one, is ever returned alongside this exception. Messages describe only the kind of failure,
 * never the data involved.
 */
public class IntegrityException extends RuntimeException {

	public IntegrityException(String message) {
		super(message);
	}

	public IntegrityException(String message, Throwable cause) {
		super(message, cause);
	}
}
