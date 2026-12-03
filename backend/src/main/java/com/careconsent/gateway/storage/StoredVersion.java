package com.careconsent.gateway.storage;

import com.careconsent.gateway.ids.Bytes32;

/**
 * What the storage pipeline hands back after a version is stored: exactly the arguments of
 * {@code RecordRegistry.registerVersion(versionId, ciphertextDigest, replacesVersionId)}, which the
 * patient's wallet signs. No CID, no key and no content.
 *
 * @param replacesVersionId the predecessor of a correction, or {@link Bytes32#ZERO} for an initial version
 */
public record StoredVersion(Bytes32 versionId, Bytes32 ciphertextDigest, Bytes32 replacesVersionId) {

	public boolean isCorrection() {
		return !replacesVersionId.isZero();
	}
}
