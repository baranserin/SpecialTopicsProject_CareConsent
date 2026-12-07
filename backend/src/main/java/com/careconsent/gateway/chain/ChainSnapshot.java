package com.careconsent.gateway.chain;

import java.math.BigInteger;
import java.util.List;
import java.util.Optional;

import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Bool;
import org.web3j.abi.datatypes.Type;
import org.web3j.abi.datatypes.Uint;
import org.web3j.abi.datatypes.generated.Uint8;
import org.web3j.protocol.core.DefaultBlockParameter;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * Read-only view of the contracts at one confirmed block. Every read of a snapshot is evaluated
 * against the same block, and {@link #now()} is that block's timestamp, so a consent decision built from
 * several reads (grant, status, release) never mixes two chain states or the server clock.
 *
 * <p>Obtain one with {@link ChainClient#snapshot()}; take a fresh one for every decision.
 */
public final class ChainSnapshot implements ConsentReads {

	private final ChainRpc rpc;

	private final ChainClient.Contracts contracts;

	private final ChainTime time;

	private final DefaultBlockParameter block;

	ChainSnapshot(ChainRpc rpc, ChainClient.Contracts contracts, ChainTime time) {
		this.rpc = rpc;
		this.contracts = contracts;
		this.time = time;
		this.block = DefaultBlockParameter.valueOf(BigInteger.valueOf(time.blockNumber()));
	}

	/** The block this snapshot reads from; its timestamp is "now". */
	@Override
	public ChainTime now() {
		return time;
	}

	// --- RecordRegistry ------------------------------------------------------------------------

	public boolean versionExists(Bytes32 versionId) {
		return bool(read(contracts.registry(), "versionExists", AbiValues.bytes32(versionId)).get(0));
	}

	/** The registered version, or empty if {@code versionId} was never registered. */
	@Override
	public Optional<AnchoredVersion> getVersion(Bytes32 versionId) {
		List<Type> v;
		try {
			v = read(contracts.registry(), "getVersion", AbiValues.bytes32(versionId));
		}
		catch (ChainRevertException ex) {
			if ("VersionNotFound".equals(ex.errorName())) {
				return Optional.empty();
			}
			throw ex;
		}
		return Optional.of(new AnchoredVersion(versionId, address(v.get(0)), bytes32(v.get(1)), bytes32(v.get(2)),
				uint64(v.get(3)), bool(v.get(4))));
	}

	/** True iff the version exists and its anchored digest equals {@code ciphertextDigest}. */
	public boolean verifyDigest(Bytes32 versionId, Bytes32 ciphertextDigest) {
		return bool(read(contracts.registry(), "verifyDigest", AbiValues.bytes32(versionId),
				AbiValues.bytes32(ciphertextDigest)).get(0));
	}

	// --- ConsentManager ------------------------------------------------------------------------

	/** The stored grant, or empty if there is none with this id. */
	@Override
	public Optional<ConsentGrant> getGrant(Bytes32 grantId) {
		List<Type> g;
		try {
			g = read(contracts.consent(), "getGrant", AbiValues.bytes32(grantId));
		}
		catch (ChainRevertException ex) {
			if ("GrantNotFound".equals(ex.errorName())) {
				return Optional.empty();
			}
			throw ex;
		}
		return Optional.of(new ConsentGrant(grantId, address(g.get(0)), address(g.get(1)), Purpose.fromCode(uint8(g.get(2))),
				bytes32(g.get(3)), uint64(g.get(4)), uint64(g.get(5)), bool(g.get(6)), uint64(g.get(7))));
	}

	public GrantStatus getGrantStatus(Bytes32 grantId) {
		return GrantStatus.fromCode(uint8(read(contracts.consent(), "getGrantStatus", AbiValues.bytes32(grantId)).get(0)));
	}

	/**
	 * The contract's own authorisation check: grant exists, not revoked, {@code now < expiresAt}, and
	 * grantee, purpose and scope commitment all match.
	 */
	@Override
	public boolean isAccessAuthorized(Bytes32 grantId, EvmAddress grantee, Purpose purpose, Bytes32 scopeCommitment) {
		return bool(read(contracts.consent(), "isAccessAuthorized", AbiValues.bytes32(grantId), AbiValues.address(grantee),
				AbiValues.purpose(purpose), AbiValues.bytes32(scopeCommitment)).get(0));
	}

	public boolean releaseExists(Bytes32 releaseId) {
		return bool(read(contracts.consent(), "releaseExists", AbiValues.bytes32(releaseId)).get(0));
	}

	/** The anchored release, or empty if no release was recorded with this id. */
	public Optional<AnchoredRelease> getRelease(Bytes32 releaseId) {
		List<Type> r;
		try {
			r = read(contracts.consent(), "getRelease", AbiValues.bytes32(releaseId));
		}
		catch (ChainRevertException ex) {
			if ("ReleaseNotFound".equals(ex.errorName())) {
				return Optional.empty();
			}
			throw ex;
		}
		return Optional.of(new AnchoredRelease(releaseId, bytes32(r.get(0)), address(r.get(1)), address(r.get(2)),
				Purpose.fromCode(uint8(r.get(3))), bytes32(r.get(4)), uint64(r.get(5))));
	}

	public boolean verifyReceiptCommitment(Bytes32 releaseId, Bytes32 receiptCommitment) {
		return bool(read(contracts.consent(), "verifyReceiptCommitment", AbiValues.bytes32(releaseId),
				AbiValues.bytes32(receiptCommitment)).get(0));
	}

	/** Whether {@code gateway} may anchor release receipts ({@code ConsentManager.authorizedGateways}). */
	public boolean isGatewayAuthorized(EvmAddress gateway) {
		return bool(read(contracts.consent(), "authorizedGateways", AbiValues.address(gateway)).get(0));
	}

	// --- ResearchSettlement --------------------------------------------------------------------

	/** The funded request with its effective status at this block, or empty if there is none. */
	@Override
	public Optional<ResearchRequest> getRequest(Bytes32 requestId) {
		List<Type> r;
		try {
			r = read(contracts.settlement(), "getRequest", AbiValues.bytes32(requestId));
		}
		catch (ChainRevertException ex) {
			if ("RequestNotFound".equals(ex.errorName())) {
				return Optional.empty();
			}
			throw ex;
		}
		return Optional.of(new ResearchRequest(requestId, address(r.get(0)), address(r.get(1)), bytes32(r.get(2)),
				uint(r.get(3)), uint64(r.get(4)), uint64(r.get(5)), RequestStatus.fromCode(uint8(r.get(6))), bytes32(r.get(7)),
				uint64(r.get(8))));
	}

	public boolean isReleaseSettled(Bytes32 releaseId) {
		return bool(read(contracts.settlement(), "isReleaseSettled", AbiValues.bytes32(releaseId)).get(0));
	}

	// --- decoding ------------------------------------------------------------------------------

	private List<Type> read(ChainClient.Contract contract, String function, Type... args) {
		String data = contract.abi().encode(function, List.of(args));
		String result = rpc.call(contract.name() + "." + function, null, contract.address(), data, block);
		return contract.abi().decode(function, result);
	}

	private static Bytes32 bytes32(Type value) {
		return Bytes32.of(((org.web3j.abi.datatypes.generated.Bytes32) value).getValue());
	}

	private static EvmAddress address(Type value) {
		try {
			return EvmAddress.of(((Address) value).getValue());
		}
		catch (IllegalArgumentException ex) {
			throw new ChainUnavailableException("the contract returned the zero address where an account was expected");
		}
	}

	private static boolean bool(Type value) {
		return ((Bool) value).getValue();
	}

	private static BigInteger uint(Type value) {
		return ((Uint) value).getValue();
	}

	private static long uint64(Type value) {
		return uint(value).longValueExact();
	}

	private static int uint8(Type value) {
		return ((Uint8) value).getValue().intValueExact();
	}
}
