package com.careconsent.gateway.auth;

/**
 * The signature was valid, but the wallet has no role on this gateway. No session is issued.
 * Maps to 403 {@code DENIED}.
 */
public class UnsupportedAccountException extends RuntimeException {

	public UnsupportedAccountException() {
		super("wallet has no role on this gateway");
	}
}
