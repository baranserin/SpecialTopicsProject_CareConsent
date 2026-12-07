package com.careconsent.gateway.access;

/**
 * The request is unknown or not addressed to / made by the caller. Both get the same 403 {@code DENIED},
 * so a caller cannot probe which request ids exist.
 */
public class NoSuchRequestException extends RuntimeException {

	public NoSuchRequestException() {
		super("no such request for this account");
	}
}
