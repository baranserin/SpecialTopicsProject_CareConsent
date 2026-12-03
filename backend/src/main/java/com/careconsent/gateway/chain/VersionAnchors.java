package com.careconsent.gateway.chain;

import java.util.Optional;

import com.careconsent.gateway.ids.Bytes32;

/**
 * Where the storage pipeline looks up what the patient registered on chain for a version
 * ({@code RecordRegistry.getVersion}). {@link ChainClient} is the real implementation; tests use a fake.
 */
public interface VersionAnchors {

	/**
	 * @return the version as registered at the latest block, or empty if it was never registered
	 * @throws ChainUnavailableException if the chain cannot be read
	 */
	Optional<AnchoredVersion> anchoredVersion(Bytes32 versionId);
}
