package com.careconsent.gateway.auth;

/**
 * Sign-in was refused: unknown, used, expired or mismatched challenge, or a signature that does not
 * belong to the challenged account. Maps to 401 {@code UNAUTHENTICATED}. The message names the failed
 * check for the server log only; clients receive a fixed text.
 */
public class AuthenticationFailedException extends RuntimeException {

	public AuthenticationFailedException(String message) {
		super(message);
	}
}
