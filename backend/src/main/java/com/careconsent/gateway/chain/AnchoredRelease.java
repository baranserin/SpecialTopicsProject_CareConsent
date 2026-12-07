package com.careconsent.gateway.chain;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * {@code IConsentManager.ReleaseCommitment}: what the chain holds for one anchored release. Only opaque
 * ids, two addresses, the purpose and the commitment to the encrypted receipt; never a version list, CID
 * or clinical content.
 *
 * @param recordedAt block timestamp of the anchoring transaction (Unix seconds)
 */
public record AnchoredRelease(Bytes32 releaseId, Bytes32 grantId, EvmAddress gateway, EvmAddress grantee,
		Purpose purpose, Bytes32 receiptCommitment, long recordedAt) {
}
