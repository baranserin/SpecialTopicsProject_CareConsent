package com.careconsent.gateway.crypto;

/**
 * The output of one AES-GCM encryption: the 12-byte nonce and the ciphertext with its 16-byte tag
 * appended (the JCE layout). Arrays are copied in and out, so instances are immutable.
 */
public record SealedPayload(byte[] nonce, byte[] ciphertextAndTag) {

	public static final int NONCE_LENGTH = 12;

	public static final int TAG_LENGTH = 16;

	public SealedPayload {
		if (nonce == null || nonce.length != NONCE_LENGTH) {
			throw new IllegalArgumentException("nonce must be 12 bytes");
		}
		if (ciphertextAndTag == null || ciphertextAndTag.length < TAG_LENGTH) {
			throw new IllegalArgumentException("ciphertext must include the 16-byte tag");
		}
		nonce = nonce.clone();
		ciphertextAndTag = ciphertextAndTag.clone();
	}

	@Override
	public byte[] nonce() {
		return nonce.clone();
	}

	@Override
	public byte[] ciphertextAndTag() {
		return ciphertextAndTag.clone();
	}

	@Override
	public boolean equals(Object obj) {
		return obj instanceof SealedPayload other
				&& java.util.Arrays.equals(nonce, other.nonce)
				&& java.util.Arrays.equals(ciphertextAndTag, other.ciphertextAndTag);
	}

	@Override
	public int hashCode() {
		return 31 * java.util.Arrays.hashCode(nonce) + java.util.Arrays.hashCode(ciphertextAndTag);
	}

	@Override
	public String toString() {
		return "SealedPayload[" + ciphertextAndTag.length + " bytes]";
	}
}
