package com.careconsent.gateway.crypto;

import java.security.SecureRandom;
import java.util.Arrays;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

/**
 * A 256-bit AES key held in memory: a per-version data key (DEK) or the key-encryption key (KEK).
 *
 * <p>Use it in try-with-resources: {@link #close()} overwrites the key bytes with zeros (NFR-04), and
 * any later use throws. The JCE may keep its own internal copy while a cipher operation runs; this
 * class keeps the copies it controls as short-lived as possible.
 */
public final class DataKey implements AutoCloseable {

	public static final int LENGTH = 32;

	private final byte[] material;

	private volatile boolean destroyed;

	private DataKey(byte[] material) {
		this.material = material;
	}

	public static DataKey generate(SecureRandom random) {
		byte[] bytes = new byte[LENGTH];
		random.nextBytes(bytes);
		return new DataKey(bytes);
	}

	/** Copies {@code bytes}; the caller remains responsible for zeroing its own array. */
	public static DataKey copyOf(byte[] bytes) {
		requireLength(bytes);
		return new DataKey(bytes.clone());
	}

	/** Takes ownership of {@code bytes} without copying; they are zeroed when this key is closed. */
	static DataKey adopt(byte[] bytes) {
		if (bytes == null || bytes.length != LENGTH) {
			if (bytes != null) {
				Arrays.fill(bytes, (byte) 0);
			}
			throw new IllegalArgumentException("AES-256 keys are 32 bytes");
		}
		return new DataKey(bytes);
	}

	private static void requireLength(byte[] bytes) {
		if (bytes == null || bytes.length != LENGTH) {
			throw new IllegalArgumentException("AES-256 keys are 32 bytes");
		}
	}

	SecretKey toSecretKey() {
		checkUsable();
		return new SecretKeySpec(material, "AES");
	}

	/**
	 * Returns a copy of the raw key, for wrapping it under the KEK. The caller must zero the returned
	 * array as soon as it is done with it.
	 */
	public byte[] copyMaterial() {
		checkUsable();
		return material.clone();
	}

	public boolean isDestroyed() {
		return destroyed;
	}

	private void checkUsable() {
		if (destroyed) {
			throw new IllegalStateException("key has been destroyed");
		}
	}

	@Override
	public void close() {
		Arrays.fill(material, (byte) 0);
		destroyed = true;
	}

	@Override
	public String toString() {
		return "DataKey[<redacted>]";
	}
}
