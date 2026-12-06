package com.careconsent.gateway.access;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ChainTime;
import com.careconsent.gateway.chain.ChainUnavailableException;
import com.careconsent.gateway.chain.ConsentChain;
import com.careconsent.gateway.chain.ConsentGrant;
import com.careconsent.gateway.chain.ConsentReads;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.ResearchRequest;
import com.careconsent.gateway.chain.VersionAnchors;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * ConsentManager and ResearchSettlement as the tests need them: grants, funded requests and a block
 * clock the test controls. {@code isAccessAuthorized} follows the contract rule (exists, not revoked,
 * {@code now < expiresAt}, grantee, purpose and commitment all match). Registry reads go to the given
 * {@link VersionAnchors}.
 */
public final class FakeConsentChain implements ConsentChain {

	public final Map<Bytes32, ConsentGrant> grants = new ConcurrentHashMap<>();

	public final Map<Bytes32, ResearchRequest> requests = new ConcurrentHashMap<>();

	public final AtomicLong time = new AtomicLong(1_800_000_000L);

	private final AtomicLong block = new AtomicLong(100);

	private final VersionAnchors anchors;

	/** When set, the contract's own check answers no regardless of the tuple (C13). */
	public volatile boolean contractRefuses;

	public volatile boolean down;

	public FakeConsentChain(VersionAnchors anchors) {
		this.anchors = anchors;
	}

	public void grant(Bytes32 grantId, EvmAddress owner, EvmAddress grantee, Purpose purpose, Bytes32 commitment,
			long expiresAt) {
		grants.put(grantId, new ConsentGrant(grantId, owner, grantee, purpose, commitment, time.get(), expiresAt, false, 0));
	}

	public void revoke(Bytes32 grantId) {
		ConsentGrant g = grants.get(grantId);
		grants.put(grantId, new ConsentGrant(g.grantId(), g.owner(), g.grantee(), g.purpose(), g.scopeCommitment(),
				g.grantedAt(), g.expiresAt(), true, time.get()));
	}

	@Override
	public ConsentReads reads() {
		if (down) {
			throw new ChainUnavailableException("fake chain is down");
		}
		ChainTime now = new ChainTime(block.incrementAndGet(), time.get());
		return new ConsentReads() {

			@Override
			public ChainTime now() {
				return now;
			}

			@Override
			public Optional<ConsentGrant> getGrant(Bytes32 grantId) {
				return Optional.ofNullable(grants.get(grantId));
			}

			@Override
			public boolean isAccessAuthorized(Bytes32 grantId, EvmAddress grantee, Purpose purpose, Bytes32 commitment) {
				ConsentGrant g = grants.get(grantId);
				return !contractRefuses && g != null && !g.revoked() && now.timestamp() < g.expiresAt()
						&& g.grantee().equals(grantee) && g.purpose() == purpose && g.scopeCommitment().equals(commitment);
			}

			@Override
			public Optional<AnchoredVersion> getVersion(Bytes32 versionId) {
				return anchors.anchoredVersion(versionId);
			}

			@Override
			public Optional<ResearchRequest> getRequest(Bytes32 requestId) {
				return Optional.ofNullable(requests.get(requestId));
			}
		};
	}
}
