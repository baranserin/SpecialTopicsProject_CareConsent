package com.careconsent.gateway.storage;

/**
 * The gateway has no manifest entry for the requested versionId.
 *
 * <p>The message never contains the identifier. How this is reported to a client is decided by the
 * caller: the consent checks of later phases run before a load, so a client that is not entitled to a
 * version never learns whether it exists.
 */
public class UnknownVersionException extends RuntimeException {

	public UnknownVersionException() {
		super("no stored record version with this identifier");
	}
}
