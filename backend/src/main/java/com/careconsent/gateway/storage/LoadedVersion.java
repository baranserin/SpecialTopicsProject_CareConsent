package com.careconsent.gateway.storage;

import java.time.Instant;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * A record version that passed digest verification and authenticated decryption.
 *
 * <p>Holds decrypted clinical content: callers pass it on only after the consent checks of later
 * phases and never log it. {@link #toString()} leaves the plaintext out.
 */
public record LoadedVersion(
		Bytes32 versionId,
		EvmAddress owner,
		String resourceType,
		Bytes32 replacesVersionId,
		Bytes32 ciphertextDigest,
		String mappingVersion,
		Instant createdAt,
		boolean retired,
		byte[] plaintext) {

	public LoadedVersion {
		plaintext = plaintext.clone();
	}

	@Override
	public byte[] plaintext() {
		return plaintext.clone();
	}

	@Override
	public boolean equals(Object obj) {
		return obj instanceof LoadedVersion other && versionId.equals(other.versionId)
				&& ciphertextDigest.equals(other.ciphertextDigest) && java.util.Arrays.equals(plaintext, other.plaintext);
	}

	@Override
	public int hashCode() {
		return versionId.hashCode();
	}

	@Override
	public String toString() {
		return "LoadedVersion[versionId=" + versionId + ", resourceType=" + resourceType + ", "
				+ plaintext.length + " bytes]";
	}
}
