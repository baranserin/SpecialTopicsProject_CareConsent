package com.careconsent.gateway.chain;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * {@code IConsentManager.ConsentGrant}: a patient-signed grant as stored on chain. Timestamps are Unix
 * seconds of the chain, never of the gateway's clock.
 */
public record ConsentGrant(Bytes32 grantId, EvmAddress owner, EvmAddress grantee, Purpose purpose,
		Bytes32 scopeCommitment, long grantedAt, long expiresAt, boolean revoked, long revokedAt) {

	/**
	 * Same rule as the contract: revocation wins, and a grant authorises only while
	 * {@code now < expiresAt} (contract-interface.md §3.3).
	 *
	 * @param now timestamp of the latest confirmed block
	 */
	public GrantStatus statusAt(long now) {
		if (revoked) {
			return GrantStatus.REVOKED;
		}
		return now < expiresAt ? GrantStatus.ACTIVE : GrantStatus.EXPIRED;
	}
}
