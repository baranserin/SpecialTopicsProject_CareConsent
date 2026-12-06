package com.careconsent.gateway.chain;

import java.util.Optional;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * The chain reads a consent decision needs, all evaluated at one confirmed block whose timestamp is
 * {@link #now()}. {@link ChainSnapshot} is the real implementation; tests use a fake.
 */
public interface ConsentReads {

	/** The block the reads are evaluated at; its timestamp is "now" for every expiry decision. */
	ChainTime now();

	Optional<ConsentGrant> getGrant(Bytes32 grantId);

	boolean isAccessAuthorized(Bytes32 grantId, EvmAddress grantee, Purpose purpose, Bytes32 scopeCommitment);

	Optional<AnchoredVersion> getVersion(Bytes32 versionId);

	Optional<ResearchRequest> getRequest(Bytes32 requestId);
}
