package com.careconsent.gateway.records;

/**
 * The versionId is unknown or belongs to another patient. Both get the same 403 {@code DENIED} answer,
 * so a caller cannot probe which versionIds exist.
 */
public class NotYourVersionException extends RuntimeException {

	public NotYourVersionException() {
		super("no such version for this patient");
	}
}
