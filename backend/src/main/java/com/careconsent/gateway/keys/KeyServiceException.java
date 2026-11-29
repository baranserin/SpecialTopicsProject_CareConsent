package com.careconsent.gateway.keys;

/**
 * The key service cannot operate: the KEK is not configured, missing or unreadable.
 *
 * <p>Maps to {@code UNAVAILABLE} (503). The gateway fails closed: no record is stored or released
 * while the key service is down. Messages never contain the KEK path or any key material.
 */
public class KeyServiceException extends RuntimeException {

	public KeyServiceException(String message) {
		super(message);
	}

	public KeyServiceException(String message, Throwable cause) {
		super(message, cause);
	}
}
