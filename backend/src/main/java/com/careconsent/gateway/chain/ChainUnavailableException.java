package com.careconsent.gateway.chain;

/**
 * The chain could not answer: the node is unreachable or too slow, reports another chain id, the
 * adapter is not configured, a contract returned no data, or a sent transaction was not mined in time.
 *
 * <p>Maps to {@code UNAVAILABLE} (503). The gateway fails closed: nothing that depends on confirmed
 * chain state is stored, released or settled. Messages name the operation only, never call data,
 * identifiers in full, or the node's raw error text.
 */
public class ChainUnavailableException extends RuntimeException {

	public ChainUnavailableException(String message) {
		super(message);
	}

	public ChainUnavailableException(String message, Throwable cause) {
		super(message, cause);
	}
}
