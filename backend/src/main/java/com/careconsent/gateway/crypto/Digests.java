package com.careconsent.gateway.crypto;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

import com.careconsent.gateway.ids.Bytes32;

/**
 * SHA-256 helpers. {@code ciphertextDigest = sha256(exact envelope bytes)} (contract-interface.md §3.1).
 */
public final class Digests {

	private Digests() {
	}

	public static Bytes32 sha256(byte[] data) {
		if (data == null) {
			throw new IllegalArgumentException("data must not be null");
		}
		try {
			return Bytes32.of(MessageDigest.getInstance("SHA-256").digest(data));
		}
		catch (NoSuchAlgorithmException ex) {
			// Every Java platform is required to provide SHA-256.
			throw new IllegalStateException("SHA-256 is not available", ex);
		}
	}

	/** {@code 0x} + 64 lowercase hex digits. */
	public static String sha256Hex(byte[] data) {
		return sha256(data).toHex();
	}
}
