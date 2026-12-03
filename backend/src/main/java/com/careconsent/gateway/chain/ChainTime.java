package com.careconsent.gateway.chain;

/**
 * The latest confirmed block: its number and its timestamp. Every expiry decision the gateway takes
 * uses {@link #timestamp()} as "now" (decision of contract-interface.md §3.3), never the server or
 * browser clock, so the gateway and the contracts always agree.
 *
 * @param timestamp block timestamp in Unix seconds
 */
public record ChainTime(long blockNumber, long timestamp) {

	/** {@code now < expiresAt}: the strict boundary the contracts use for grants and requests. */
	public boolean isBefore(long expiresAt) {
		return timestamp < expiresAt;
	}
}
