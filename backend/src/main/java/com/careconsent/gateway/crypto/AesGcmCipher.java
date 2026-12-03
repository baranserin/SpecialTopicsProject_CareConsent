package com.careconsent.gateway.crypto;

import java.security.GeneralSecurityException;
import java.security.SecureRandom;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;

import org.springframework.stereotype.Component;

import com.careconsent.gateway.ids.Bytes32;

/**
 * AES-256-GCM with a fresh 96-bit {@link SecureRandom} nonce per encryption and a 128-bit tag
 * (FR-06, NFR-01; decision D4).
 *
 * <p>For record envelopes the additional authenticated data is the 32-byte {@code versionId}, so an
 * envelope only decrypts under the version it was written for. Decryption is all-or-nothing: the JCE
 * verifies the tag before releasing any plaintext, and every failure surfaces as
 * {@link IntegrityException} with nothing returned.
 */
@Component
public class AesGcmCipher {

	private static final String TRANSFORMATION = "AES/GCM/NoPadding";

	private static final int TAG_BITS = SealedPayload.TAG_LENGTH * 8;

	private final SecureRandom random;

	public AesGcmCipher() {
		this(new SecureRandom());
	}

	AesGcmCipher(SecureRandom random) {
		this.random = random;
	}

	/** Encrypts one record version and returns the complete CCE1 envelope. */
	public byte[] encryptEnvelope(DataKey key, Bytes32 versionId, byte[] plaintext) {
		return EnvelopeCodec.encode(seal(key, requireVersionId(versionId).toBytes(), plaintext));
	}

	/**
	 * Checks the envelope layout, then authenticates and decrypts it.
	 *
	 * @throws IntegrityException if the envelope is malformed, was altered, belongs to another
	 *         version, or was encrypted under another key
	 */
	public byte[] decryptEnvelope(DataKey key, Bytes32 versionId, byte[] envelope) {
		byte[] aad = requireVersionId(versionId).toBytes();
		return open(key, aad, EnvelopeCodec.decode(envelope));
	}

	/** Low-level AES-GCM encryption with caller-supplied AAD (also used to wrap DEKs under the KEK). */
	public SealedPayload seal(DataKey key, byte[] aad, byte[] plaintext) {
		if (plaintext == null) {
			throw new IllegalArgumentException("plaintext must not be null");
		}
		byte[] nonce = new byte[SealedPayload.NONCE_LENGTH];
		random.nextBytes(nonce);
		try {
			Cipher cipher = Cipher.getInstance(TRANSFORMATION);
			cipher.init(Cipher.ENCRYPT_MODE, key.toSecretKey(), new GCMParameterSpec(TAG_BITS, nonce));
			cipher.updateAAD(aad);
			return new SealedPayload(nonce, cipher.doFinal(plaintext));
		}
		catch (GeneralSecurityException ex) {
			throw new IllegalStateException("AES-GCM encryption is unavailable", ex);
		}
	}

	/** Low-level AES-GCM decryption; see {@link #decryptEnvelope}. */
	public byte[] open(DataKey key, byte[] aad, SealedPayload sealed) {
		try {
			Cipher cipher = Cipher.getInstance(TRANSFORMATION);
			cipher.init(Cipher.DECRYPT_MODE, key.toSecretKey(), new GCMParameterSpec(TAG_BITS, sealed.nonce()));
			cipher.updateAAD(aad);
			return cipher.doFinal(sealed.ciphertextAndTag());
		}
		catch (AEADBadTagException ex) {
			// Deliberately no cause: the message is the whole story and must not carry data.
			throw new IntegrityException("authentication failed: data altered or wrong key");
		}
		catch (GeneralSecurityException ex) {
			throw new IntegrityException("decryption failed", ex);
		}
	}

	private static Bytes32 requireVersionId(Bytes32 versionId) {
		if (versionId == null) {
			throw new IllegalArgumentException("versionId is required as AAD");
		}
		return versionId.requireNonZero();
	}
}
