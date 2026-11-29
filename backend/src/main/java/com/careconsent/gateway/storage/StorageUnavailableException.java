package com.careconsent.gateway.storage;

/**
 * Encrypted storage could not complete an operation: a node is unreachable, too slow, answered with
 * an error, or did not confirm a pin.
 *
 * <p>Maps to {@code UNAVAILABLE} (503) and is kept distinct from an empty result (FR-27, NFR-16).
 * The gateway fails closed. Messages name the node and the operation only, never a CID or content,
 * and never echo the node's own error text (which can contain the CID).
 */
public class StorageUnavailableException extends RuntimeException {

	public StorageUnavailableException(String message) {
		super(message);
	}

	public StorageUnavailableException(String message, Throwable cause) {
		super(message, cause);
	}
}
