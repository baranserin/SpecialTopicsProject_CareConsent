package com.careconsent.gateway.chain;

/**
 * {@code IConsentManager.Purpose} ({@code uint8}). The ordinal is the on-chain value, so the constants
 * must stay in the Solidity declaration order.
 */
public enum Purpose {

	/** Invalid sentinel; rejected by the contracts. */
	NONE,

	/** Clinical care access by a named clinician. */
	TREATMENT,

	/** A separately approved research export; never satisfied by a treatment grant. */
	RESEARCH;

	public int code() {
		return ordinal();
	}

	public static Purpose fromCode(int code) {
		Purpose[] all = values();
		if (code < 0 || code >= all.length) {
			throw new IllegalArgumentException("unknown Purpose " + code);
		}
		return all[code];
	}
}
