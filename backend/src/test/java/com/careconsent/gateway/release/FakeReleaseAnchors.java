package com.careconsent.gateway.release;

import java.math.BigInteger;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

import com.careconsent.gateway.access.FakeConsentChain;
import com.careconsent.gateway.chain.AnchoredRelease;
import com.careconsent.gateway.chain.ChainRevertException;
import com.careconsent.gateway.chain.ChainUnavailableException;
import com.careconsent.gateway.chain.ConfirmedTransaction;
import com.careconsent.gateway.chain.ConsentGrant;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.ReleaseAnchors;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.chain.ResearchRequest;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * {@code recordRelease} and {@code settleResearch} with the revert rules of {@code ConsentManager.sol} and
 * {@code ResearchSettlement.sol}, over the grants, requests and block time of a {@link FakeConsentChain}.
 * Keeps the patient credit balances and the settlement events, and can refuse, time out, or time out after
 * the transaction was in fact mined (uncertain outcome, TC-ERR-002).
 */
final class FakeReleaseAnchors implements ReleaseAnchors {

	enum Mode {
		NORMAL,
		/** The contract reverts with {@link #revertError}. */
		REVERT,
		/** No confirmation in time; nothing was mined. */
		TIMEOUT,
		/** No confirmation in time, but the transaction was mined. */
		TIMEOUT_AFTER_MINING,
		/** The node cannot be reached at all, for writes and reads. */
		DOWN
	}

	static final EvmAddress GATEWAY = EvmAddress.of("0x70997970C51812dc3A010C7d01b50e0d17dc79C8"); // Anvil #1

	final FakeConsentChain chain;

	final Map<Bytes32, AnchoredRelease> releases = new ConcurrentHashMap<>();

	final Map<Bytes32, Bytes32> settledReleases = new ConcurrentHashMap<>();

	final Map<EvmAddress, BigInteger> balances = new ConcurrentHashMap<>();

	/** Every gateway call in order: {@code recordRelease <id>}, {@code settleResearch <request> <release>}. */
	final List<String> calls = new CopyOnWriteArrayList<>();

	/** One entry per {@code ResearchSettled} event. */
	final List<Bytes32> settlementEvents = new CopyOnWriteArrayList<>();

	final AtomicReference<Mode> recordMode = new AtomicReference<>(Mode.NORMAL);

	final AtomicReference<Mode> settleMode = new AtomicReference<>(Mode.NORMAL);

	volatile String revertError = "GrantIsRevoked";

	private final AtomicLong block = new AtomicLong(5_000);

	FakeReleaseAnchors(FakeConsentChain chain) {
		this.chain = chain;
	}

	void reset() {
		releases.clear();
		settledReleases.clear();
		balances.clear();
		calls.clear();
		settlementEvents.clear();
		recordMode.set(Mode.NORMAL);
		settleMode.set(Mode.NORMAL);
	}

	BigInteger balance(EvmAddress account) {
		return balances.getOrDefault(account, BigInteger.ZERO);
	}

	@Override
	public ConfirmedTransaction recordRelease(Bytes32 releaseId, Bytes32 grantId, EvmAddress grantee, Purpose purpose,
			Bytes32 scopeCommitment, Bytes32 receiptCommitment) {
		calls.add("recordRelease " + releaseId.toHex());
		Mode mode = recordMode.get();
		switch (mode) {
			case REVERT -> throw new ChainRevertException("ConsentManager.recordRelease", revertError);
			case TIMEOUT, DOWN -> throw new ChainUnavailableException("no receipt for ConsentManager.recordRelease in time");
			default -> {
			}
		}
		if (releases.containsKey(releaseId)) {
			throw revert("ReleaseAlreadyRecorded");
		}
		ConsentGrant g = chain.grants.get(grantId);
		long now = chain.time.get();
		if (g == null) {
			throw revert("GrantNotFound");
		}
		if (g.revoked()) {
			throw revert("GrantIsRevoked");
		}
		if (now >= g.expiresAt()) {
			throw revert("GrantIsExpired");
		}
		if (!g.grantee().equals(grantee)) {
			throw revert("GranteeMismatch");
		}
		if (g.purpose() != purpose) {
			throw revert("PurposeMismatch");
		}
		if (!g.scopeCommitment().equals(scopeCommitment)) {
			throw revert("ScopeMismatch");
		}
		releases.put(releaseId, new AnchoredRelease(releaseId, grantId, GATEWAY, grantee, purpose, receiptCommitment, now));
		if (mode == Mode.TIMEOUT_AFTER_MINING) {
			throw new ChainUnavailableException("no receipt for ConsentManager.recordRelease in time");
		}
		return mined();
	}

	@Override
	public ConfirmedTransaction settleResearch(Bytes32 requestId, Bytes32 releaseId) {
		calls.add("settleResearch " + requestId.toHex() + " " + releaseId.toHex());
		Mode mode = settleMode.get();
		switch (mode) {
			case REVERT -> throw new ChainRevertException("ResearchSettlement.settleResearch", revertError);
			case TIMEOUT, DOWN -> throw new ChainUnavailableException("no receipt for ResearchSettlement.settleResearch in time");
			default -> {
			}
		}
		long now = chain.time.get();
		if (settledReleases.containsKey(releaseId)) {
			throw revert("ReleaseAlreadySettled");
		}
		ResearchRequest req = chain.requests.get(requestId);
		if (req == null) {
			throw revert("RequestNotFound");
		}
		if (req.status() == RequestStatus.SETTLED) {
			throw revert("RequestAlreadySettled");
		}
		if (req.status() != RequestStatus.FUNDED) {
			throw revert("RequestAlreadyRefused");
		}
		if (now >= req.expiresAt()) {
			throw revert("RequestIsExpired");
		}
		AnchoredRelease rel = releases.get(releaseId);
		if (rel == null) {
			throw revert("ReleaseNotAttested");
		}
		ConsentGrant g = chain.grants.get(rel.grantId());
		if (rel.purpose() != Purpose.RESEARCH || g.purpose() != Purpose.RESEARCH) {
			throw revert("NotResearchPurpose");
		}
		if (g.revoked()) {
			throw revert("GrantIsRevoked");
		}
		if (now >= g.expiresAt()) {
			throw revert("GrantIsExpired");
		}
		if (!g.owner().equals(req.patient())) {
			throw revert("PatientMismatch");
		}
		if (!rel.grantee().equals(req.researcher()) || !g.grantee().equals(req.researcher())) {
			throw revert("ResearcherMismatch");
		}
		if (!g.scopeCommitment().equals(req.scopeCommitment())) {
			throw revert("ScopeMismatch");
		}
		chain.requests.put(requestId, new ResearchRequest(requestId, req.researcher(), req.patient(), req.scopeCommitment(),
				req.fee(), req.fundedAt(), req.expiresAt(), RequestStatus.SETTLED, releaseId, now));
		settledReleases.put(releaseId, requestId);
		balances.merge(req.patient(), req.fee(), BigInteger::add);
		settlementEvents.add(releaseId);
		if (mode == Mode.TIMEOUT_AFTER_MINING) {
			throw new ChainUnavailableException("no receipt for ResearchSettlement.settleResearch in time");
		}
		return mined();
	}

	@Override
	public Optional<AnchoredRelease> release(Bytes32 releaseId) {
		if (recordMode.get() == Mode.DOWN || chain.down) {
			throw new ChainUnavailableException("fake chain is down");
		}
		return Optional.ofNullable(releases.get(releaseId));
	}

	@Override
	public boolean isReleaseSettled(Bytes32 releaseId) {
		if (settleMode.get() == Mode.DOWN || chain.down) {
			throw new ChainUnavailableException("fake chain is down");
		}
		return settledReleases.containsKey(releaseId);
	}

	@Override
	public EvmAddress gatewayAddress() {
		return GATEWAY;
	}

	private ConfirmedTransaction mined() {
		long n = block.incrementAndGet();
		return new ConfirmedTransaction(Digests.sha256(("tx" + n).getBytes()), n);
	}

	private static ChainRevertException revert(String error) {
		return new ChainRevertException("fake", error);
	}
}
