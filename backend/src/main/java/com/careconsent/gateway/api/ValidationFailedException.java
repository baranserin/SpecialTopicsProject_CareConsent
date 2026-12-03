package com.careconsent.gateway.api;

/**
 * A request was rejected before any work was done: missing or malformed input.
 *
 * <p>Maps to {@code VALIDATION_FAILED} (422). The message is written by the gateway, names only the
 * offending field and the rule it broke, and is safe to return to the client. It never repeats the
 * submitted value.
 */
public class ValidationFailedException extends RuntimeException {

	public ValidationFailedException(String message) {
		super(message);
	}
}
