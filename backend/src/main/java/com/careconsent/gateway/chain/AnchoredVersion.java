package com.careconsent.gateway.chain;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * {@code IRecordRegistry.RecordVersion}: what the chain holds for one registered record version. No
 * CID, key or content: only the owner, the ciphertext digest and the lineage pointer.
 *
 * @param replacesVersionId predecessor of a correction, or {@link Bytes32#ZERO}
 * @param registeredAt block timestamp of the registration (Unix seconds)
 */
public record AnchoredVersion(Bytes32 versionId, EvmAddress owner, Bytes32 ciphertextDigest,
		Bytes32 replacesVersionId, long registeredAt, boolean retired) {
}
