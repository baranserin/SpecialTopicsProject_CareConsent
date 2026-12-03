package com.careconsent.gateway.crypto;

import java.nio.ByteBuffer;
import java.util.Arrays;

/**
 * Reads and writes the encrypted record envelope stored on IPFS (decision D3 in
 * docs/backend-architecture.md):
 *
 * <pre>
 *   offset  length  field
 *   0       4       magic "CCE1" (ASCII)
 *   4       1       format version 0x01
 *   5       12      AES-GCM nonce
 *   17      n + 16  ciphertext ‖ GCM tag
 * </pre>
 *
 * <p>The {@code ciphertextDigest} anchored on chain is SHA-256 over these exact bytes. Anything that
 * does not match the layout is rejected with {@link IntegrityException} before any decryption is tried.
 */
public final class EnvelopeCodec {

	static final byte[] MAGIC = { 'C', 'C', 'E', '1' };

	static final byte FORMAT_V1 = 0x01;

	public static final int HEADER_LENGTH = MAGIC.length + 1;

	/** Header, nonce and tag: the size of an envelope around an empty plaintext. */
	public static final int OVERHEAD = HEADER_LENGTH + SealedPayload.NONCE_LENGTH + SealedPayload.TAG_LENGTH;

	/** Upper bound on an envelope the gateway will accept (16 MiB of plaintext plus overhead). */
	public static final int MAX_LENGTH = 16 * 1024 * 1024 + OVERHEAD;

	private EnvelopeCodec() {
	}

	public static byte[] encode(SealedPayload payload) {
		byte[] nonce = payload.nonce();
		byte[] body = payload.ciphertextAndTag();
		if (HEADER_LENGTH + nonce.length + body.length > MAX_LENGTH) {
			throw new IllegalArgumentException("envelope exceeds the maximum size");
		}
		return ByteBuffer.allocate(HEADER_LENGTH + nonce.length + body.length)
				.put(MAGIC)
				.put(FORMAT_V1)
				.put(nonce)
				.put(body)
				.array();
	}

	public static SealedPayload decode(byte[] envelope) {
		if (envelope == null || envelope.length < OVERHEAD) {
			throw new IntegrityException("envelope is truncated");
		}
		if (envelope.length > MAX_LENGTH) {
			throw new IntegrityException("envelope exceeds the maximum size");
		}
		if (!Arrays.equals(envelope, 0, MAGIC.length, MAGIC, 0, MAGIC.length)) {
			throw new IntegrityException("envelope magic is not CCE1");
		}
		if (envelope[MAGIC.length] != FORMAT_V1) {
			throw new IntegrityException("unsupported envelope format version");
		}
		int nonceEnd = HEADER_LENGTH + SealedPayload.NONCE_LENGTH;
		return new SealedPayload(
				Arrays.copyOfRange(envelope, HEADER_LENGTH, nonceEnd),
				Arrays.copyOfRange(envelope, nonceEnd, envelope.length));
	}
}
