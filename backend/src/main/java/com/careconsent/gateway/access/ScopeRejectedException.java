package com.careconsent.gateway.access;

import com.careconsent.gateway.api.ValidationFailedException;

/**
 * A scope names one of the patient's own versions that cannot be shared: not registered on chain yet,
 * registered with another digest, or retired. Reported as 422 {@code VALIDATION_FAILED}.
 */
public class ScopeRejectedException extends ValidationFailedException {

	public ScopeRejectedException(String message) {
		super(message);
	}
}
