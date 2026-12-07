package com.careconsent.gateway.auth;

/**
 * Too many unused challenges are outstanding; the gateway refuses new ones rather than grow its memory
 * without limit. Maps to 503 {@code UNAVAILABLE}.
 */
public class ChallengeCapacityException extends RuntimeException {

	public ChallengeCapacityException() {
		super("too many pending sign-in challenges");
	}
}
