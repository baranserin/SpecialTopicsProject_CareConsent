package com.careconsent.gateway.storage;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ChainUnavailableException;
import com.careconsent.gateway.chain.VersionAnchors;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.manifest.StorageManifestRepository;

/**
 * A stand-in for RecordRegistry. By default every stored version counts as registered by its owner with
 * the digest the pipeline returned, i.e. the patient's wallet registered exactly what was stored. Tests
 * can override a version (unregistered, other digest, other owner) or take the chain down.
 */
public final class FakeAnchors implements VersionAnchors {

	private final StorageManifestRepository manifest;

	private final Map<Bytes32, Optional<AnchoredVersion>> overrides = new ConcurrentHashMap<>();

	public volatile boolean down;

	FakeAnchors(StorageManifestRepository manifest) {
		this.manifest = manifest;
	}

	public void set(Bytes32 versionId, AnchoredVersion anchored) {
		overrides.put(versionId, Optional.of(anchored));
	}

	public void unregister(Bytes32 versionId) {
		overrides.put(versionId, Optional.empty());
	}

	@Override
	public Optional<AnchoredVersion> anchoredVersion(Bytes32 versionId) {
		if (down) {
			throw new ChainUnavailableException("fake chain is down");
		}
		Optional<AnchoredVersion> override = overrides.get(versionId);
		if (override != null) {
			return override;
		}
		return manifest.findByVersionId(versionId).map(e -> new AnchoredVersion(e.versionId(), e.owner(),
				e.ciphertextDigest(), e.replacesVersionId(), e.createdAt().getEpochSecond(), false));
	}
}
