package com.careconsent.gateway.chain;

import java.util.Optional;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * The gateway's own chain writes and the release reads that go with them: anchoring a receipt commitment
 * ({@code ConsentManager.recordRelease}) and attesting a research release for payment
 * ({@code ResearchSettlement.settleResearch}). {@link ChainClient} is the real implementation; tests use
 * a fake that applies the same contract rules.
 */
public interface ReleaseAnchors {

	/**
	 * @return the mined transaction; only then may the release be reported as recorded
	 * @throws ChainRevertException if the contract refuses (revoked, expired, mismatch, duplicate, not allowlisted)
	 * @throws ChainUnavailableException if the outcome could not be confirmed in time
	 */
	ConfirmedTransaction recordRelease(Bytes32 releaseId, Bytes32 grantId, EvmAddress grantee, Purpose purpose,
			Bytes32 scopeCommitment, Bytes32 receiptCommitment);

	/** @see #recordRelease for the exceptions */
	ConfirmedTransaction settleResearch(Bytes32 requestId, Bytes32 releaseId);

	/**
	 * @return the anchored release at the latest block, or empty if none was recorded with this id
	 * @throws ChainUnavailableException if the chain cannot be read
	 */
	Optional<AnchoredRelease> release(Bytes32 releaseId);

	/** {@code ResearchSettlement.isReleaseSettled} at the latest block. */
	boolean isReleaseSettled(Bytes32 releaseId);

	/** The allowlisted account the gateway signs with. */
	EvmAddress gatewayAddress();
}
