package com.careconsent.gateway.keys;

import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.Base64;

import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.crypto.SealedPayload;

/**
 * A per-version data key encrypted under the KEK: the {@code wrappedKeyRef} kept in the protected
 * storage manifest. It is not secret on its own, but it is never sent on chain or to clients.
 *
 * <pre>
 *   offset  length  field
 *   0       4       magic "CCK1" (ASCII)
 *   4       1       format version 0x01
 *   5       12      AES-GCM nonce
 *   17      48      wrapped 32-byte DEK ‖ 16-byte GCM tag   (AAD = versionId)
 * </pre>
 */
public final class WrappedKey {

	static final byte[] MAGIC = { 'C', 'C', 'K', '1' };

	static final byte FORMAT_V1 = 0x01;

	public static final int LENGTH = MAGIC.length + 1 + SealedPayload.NONCE_LENGTH + DataKey.LENGTH
			+ SealedPayload.TAG_LENGTH;

	private final byte[] encoded;

	private WrappedKey(byte[] encoded) {
		this.encoded = encoded;
	}

	static WrappedKey of(SealedPayload sealed) {
		byte[] nonce = sealed.nonce();
		byte[] body = sealed.ciphertextAndTag();
		if (body.length != DataKey.LENGTH + SealedPayload.TAG_LENGTH) {
			throw new IllegalArgumentException("wrapped key must hold a 32-byte key");
		}
		return new WrappedKey(ByteBuffer.allocate(LENGTH).put(MAGIC).put(FORMAT_V1).put(nonce).put(body).array());
	}

	/** Parses stored bytes; anything malformed is an integrity failure. */
	public static WrappedKey fromBytes(byte[] bytes) {
		if (bytes == null || bytes.length != LENGTH) {
			throw new IntegrityException("wrapped key has the wrong length");
		}
		if (!Arrays.equals(bytes, 0, MAGIC.length, MAGIC, 0, MAGIC.length)) {
			throw new IntegrityException("wrapped key magic is not CCK1");
		}
		if (bytes[MAGIC.length] != FORMAT_V1) {
			throw new IntegrityException("unsupported wrapped key format version");
		}
		return new WrappedKey(bytes.clone());
	}

	public static WrappedKey fromBase64(String text) {
		try {
			return fromBytes(Base64.getDecoder().decode(text));
		}
		catch (IllegalArgumentException | NullPointerException ex) {
			throw new IntegrityException("wrapped key is not valid base64");
		}
	}

	SealedPayload sealed() {
		int nonceEnd = MAGIC.length + 1 + SealedPayload.NONCE_LENGTH;
		return new SealedPayload(Arrays.copyOfRange(encoded, MAGIC.length + 1, nonceEnd),
				Arrays.copyOfRange(encoded, nonceEnd, LENGTH));
	}

	public byte[] toBytes() {
		return encoded.clone();
	}

	public String toBase64() {
		return Base64.getEncoder().encodeToString(encoded);
	}

	@Override
	public boolean equals(Object obj) {
		return obj instanceof WrappedKey other && Arrays.equals(encoded, other.encoded);
	}

	@Override
	public int hashCode() {
		return Arrays.hashCode(encoded);
	}

	@Override
	public String toString() {
		return "WrappedKey[<redacted>]";
	}
}
