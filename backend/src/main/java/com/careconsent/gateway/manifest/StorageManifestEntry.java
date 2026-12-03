package com.careconsent.gateway.manifest;

import java.time.Instant;
import java.util.Arrays;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * One row of the protected storage manifest (decision D9): everything the gateway needs to find,
 * verify and decrypt one record version, and nothing that may leave the gateway.
 *
 * @param versionId opaque version identifier, also the AAD of the envelope and of the wrapped key
 * @param owner patient wallet that owns the version
 * @param resourceType FHIR resource type of the encrypted record
 * @param replacesVersionId predecessor of a correction, or {@link Bytes32#ZERO} for an initial version
 * @param cidEncrypted IPFS CID encrypted under the KEK (never stored or returned in clear)
 * @param wrappedKey per-version data key wrapped under the KEK (the {@code wrappedKeyRef}, CCK1 format)
 * @param ciphertextDigest SHA-256 of the exact envelope bytes, as registered on chain
 * @param mappingVersion version of the FHIR-to-RDF mapping used for the encrypted payload
 * @param createdAt when the gateway stored the version
 * @param retired whether the version has been retired
 */
public record StorageManifestEntry(
		Bytes32 versionId,
		EvmAddress owner,
		String resourceType,
		Bytes32 replacesVersionId,
		byte[] cidEncrypted,
		byte[] wrappedKey,
		Bytes32 ciphertextDigest,
		String mappingVersion,
		Instant createdAt,
		boolean retired) {

	public StorageManifestEntry {
		if (versionId == null || owner == null || resourceType == null || cidEncrypted == null
				|| wrappedKey == null || ciphertextDigest == null || mappingVersion == null || createdAt == null) {
			throw new IllegalArgumentException("manifest entries have no optional fields except replacesVersionId");
		}
		versionId.requireNonZero();
		ciphertextDigest.requireNonZero();
		replacesVersionId = replacesVersionId == null ? Bytes32.ZERO : replacesVersionId;
		if (replacesVersionId.equals(versionId)) {
			throw new IllegalArgumentException("a version cannot replace itself");
		}
		cidEncrypted = cidEncrypted.clone();
		wrappedKey = wrappedKey.clone();
	}

	/** True for a correction, i.e. a version that names a predecessor. */
	public boolean isCorrection() {
		return !replacesVersionId.isZero();
	}

	@Override
	public byte[] cidEncrypted() {
		return cidEncrypted.clone();
	}

	@Override
	public byte[] wrappedKey() {
		return wrappedKey.clone();
	}

	@Override
	public boolean equals(Object obj) {
		return obj instanceof StorageManifestEntry other
				&& versionId.equals(other.versionId)
				&& owner.equals(other.owner)
				&& resourceType.equals(other.resourceType)
				&& replacesVersionId.equals(other.replacesVersionId)
				&& Arrays.equals(cidEncrypted, other.cidEncrypted)
				&& Arrays.equals(wrappedKey, other.wrappedKey)
				&& ciphertextDigest.equals(other.ciphertextDigest)
				&& mappingVersion.equals(other.mappingVersion)
				&& createdAt.equals(other.createdAt)
				&& retired == other.retired;
	}

	@Override
	public int hashCode() {
		return versionId.hashCode();
	}

	/** Safe for logs: shortened identifiers, no CID, no key material. */
	@Override
	public String toString() {
		return "StorageManifestEntry[versionId=" + versionId + ", owner=" + owner + ", resourceType=" + resourceType
				+ ", replacesVersionId=" + (isCorrection() ? replacesVersionId : "<none>")
				+ ", ciphertextDigest=" + ciphertextDigest + ", mappingVersion=" + mappingVersion
				+ ", createdAt=" + createdAt + ", retired=" + retired + "]";
	}
}
