package com.careconsent.gateway.chain;

import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.web3j.crypto.Credentials;
import org.web3j.protocol.Web3j;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * The gateway's EVM adapter (web3j) for RecordRegistry, ConsentManager and ResearchSettlement.
 *
 * <p>Reads go through a {@link ChainSnapshot} pinned to the latest confirmed block. The only writes are
 * the two the gateway itself is allowed to make, {@code recordRelease} and {@code settleResearch}, signed
 * with the allowlisted gateway key; patient and researcher transactions are signed in their wallets and
 * never pass through here. Function
 * definitions come from {@code contracts/abi}; at startup the adapter checks that every function it uses
 * still has the signature it expects, and refuses to start otherwise.
 *
 * <p>Starting the gateway never contacts the chain. If the contract addresses are not configured, or
 * the node is down or on another chain id, each call fails closed with {@link ChainUnavailableException}.
 */
@Component
public class ChainClient implements VersionAnchors, ConsentChain, ReleaseAnchors {

	private static final Logger log = LoggerFactory.getLogger(ChainClient.class);

	public static final String RECORD_REGISTRY = "RecordRegistry";

	public static final String CONSENT_MANAGER = "ConsentManager";

	public static final String RESEARCH_SETTLEMENT = "ResearchSettlement";

	/** One deployed contract: its ABI and its address ({@code null} when not configured). */
	record Contract(String name, ContractAbi abi, String address) {
	}

	record Contracts(Contract registry, Contract consent, Contract settlement) {
	}

	private final ContractAbi registryAbi = ContractAbi.load(RECORD_REGISTRY);

	private final ContractAbi consentAbi = ContractAbi.load(CONSENT_MANAGER);

	private final ContractAbi settlementAbi = ContractAbi.load(RESEARCH_SETTLEMENT);

	private final CareConsentProperties.Chain config;

	private final ChainRpc rpc;

	private static final Pattern PRIVATE_KEY = Pattern.compile("(0x)?[0-9a-fA-F]{64}");

	private volatile Credentials signer;

	public ChainClient(CareConsentProperties properties, Web3j web3j) {
		this.config = properties.chain();
		requireExpectedAbi();
		this.rpc = new ChainRpc(web3j, config.chainId(), new RevertDecoder(registryAbi, consentAbi, settlementAbi));
	}

	/**
	 * A read-only view at the latest block. Its {@link ChainSnapshot#now()} is the block timestamp the
	 * gateway uses as "now" for every expiry decision.
	 */
	public ChainSnapshot snapshot() {
		Contracts contracts = contracts();
		return new ChainSnapshot(rpc, contracts, rpc.latestBlock());
	}

	@Override
	public ConsentReads reads() {
		return snapshot();
	}

	/** {@code RecordRegistry.getVersion} at the latest block. */
	@Override
	public Optional<AnchoredVersion> anchoredVersion(Bytes32 versionId) {
		return snapshot().getVersion(versionId);
	}

	/** The latest confirmed block's number and timestamp. */
	public ChainTime now() {
		return rpc.latestBlock();
	}

	/**
	 * Anchors the commitment of an encrypted release receipt: {@code ConsentManager.recordRelease}. The
	 * contract re-validates the grant atomically (exists, not revoked, {@code now < expiresAt}, grantee,
	 * purpose and scope), so a release whose consent lapsed after the gateway's own check still fails.
	 *
	 * <p>The call data carries only opaque ids, an address, the purpose and two commitments: never a CID,
	 * key or clinical content.
	 *
	 * @return the mined transaction; only then may the release be reported as recorded
	 * @throws ChainRevertException with the contract's error name if the chain refuses
	 * @throws ChainUnavailableException if the outcome could not be confirmed
	 */
	@Override
	public ConfirmedTransaction recordRelease(Bytes32 releaseId, Bytes32 grantId, EvmAddress grantee, Purpose purpose,
			Bytes32 scopeCommitment, Bytes32 receiptCommitment) {
		Contract consent = contracts().consent();
		String data = consent.abi().encode("recordRelease", List.of(AbiValues.bytes32(releaseId), AbiValues.bytes32(grantId),
				AbiValues.address(grantee), AbiValues.purpose(purpose), AbiValues.bytes32(scopeCommitment),
				AbiValues.bytes32(receiptCommitment)));
		ConfirmedTransaction tx = transact(consent, "recordRelease", data);
		log.info("Anchored release {} in block {}", releaseId, tx.blockNumber());
		return tx;
	}

	/**
	 * Pays the patient for an attested research release: {@code ResearchSettlement.settleResearch}. The
	 * contract enforces once-only settlement per release and per request.
	 */
	@Override
	public ConfirmedTransaction settleResearch(Bytes32 requestId, Bytes32 releaseId) {
		Contract settlement = contracts().settlement();
		String data = settlement.abi().encode("settleResearch",
				List.of(AbiValues.bytes32(requestId), AbiValues.bytes32(releaseId)));
		ConfirmedTransaction tx = transact(settlement, "settleResearch", data);
		log.info("Settled research request {} for release {} in block {}", requestId, releaseId, tx.blockNumber());
		return tx;
	}

	/** {@code ConsentManager.getRelease} at the latest block. */
	@Override
	public Optional<AnchoredRelease> release(Bytes32 releaseId) {
		return snapshot().getRelease(releaseId);
	}

	/** {@code ResearchSettlement.isReleaseSettled} at the latest block. */
	@Override
	public boolean isReleaseSettled(Bytes32 releaseId) {
		return snapshot().isReleaseSettled(releaseId);
	}

	/** Address of the gateway signer, derived from the configured key. */
	@Override
	public EvmAddress gatewayAddress() {
		return EvmAddress.of(signer().getAddress());
	}

	private ConfirmedTransaction transact(Contract contract, String function, String data) {
		return rpc.transact(contract.name() + "." + function, signer(), contract.address(), data,
				config.receiptTimeout(), config.pollInterval());
	}

	/** The gateway key, parsed once. Its value never appears in an exception or a log line. */
	private Credentials signer() {
		Credentials current = signer;
		if (current == null) {
			String key = config.gatewayPrivateKey();
			if (key == null || key.isBlank()) {
				throw new ChainUnavailableException("the gateway signer key is not configured (CC_GATEWAY_PRIVATE_KEY)");
			}
			if (!PRIVATE_KEY.matcher(key.trim()).matches()) {
				throw new ChainUnavailableException("the configured gateway signer key is malformed");
			}
			current = Credentials.create(key.trim());
			signer = current;
		}
		return current;
	}

	/** Configured contracts, or fails closed if any address is missing or malformed. */
	Contracts contracts() {
		return new Contracts(new Contract(RECORD_REGISTRY, registryAbi, address("RecordRegistry", config.recordRegistryAddress())),
				new Contract(CONSENT_MANAGER, consentAbi, address("ConsentManager", config.consentManagerAddress())),
				new Contract(RESEARCH_SETTLEMENT, settlementAbi,
						address("ResearchSettlement", config.researchSettlementAddress())));
	}

	private static String address(String contract, String configured) {
		if (configured == null || configured.isBlank()) {
			throw new ChainUnavailableException("the " + contract + " address is not configured (see scripts/chain/deploy-local.sh)");
		}
		try {
			return EvmAddress.of(configured.trim()).value();
		}
		catch (IllegalArgumentException ex) {
			throw new ChainUnavailableException("the configured " + contract + " address is not a valid address");
		}
	}

	/** Fails the startup if contracts/abi no longer matches what this adapter encodes and decodes. */
	private void requireExpectedAbi() {
		List<String> b32 = List.of("bytes32");
		List<String> b32b32 = List.of("bytes32", "bytes32");
		List<String> bool = List.of("bool");

		registryAbi.require("versionExists", b32, bool);
		registryAbi.require("getVersion", b32, List.of("address", "bytes32", "bytes32", "uint64", "bool"));
		registryAbi.require("verifyDigest", b32b32, bool);

		consentAbi.require("getGrant", b32,
				List.of("address", "address", "uint8", "bytes32", "uint64", "uint64", "bool", "uint64"));
		consentAbi.require("getGrantStatus", b32, List.of("uint8"));
		consentAbi.require("isAccessAuthorized", List.of("bytes32", "address", "uint8", "bytes32"), bool);
		consentAbi.require("releaseExists", b32, bool);
		consentAbi.require("verifyReceiptCommitment", b32b32, bool);
		consentAbi.require("getRelease", b32, List.of("bytes32", "address", "address", "uint8", "bytes32", "uint64"));
		consentAbi.require("authorizedGateways", List.of("address"), bool);
		consentAbi.require("recordRelease", List.of("bytes32", "bytes32", "address", "uint8", "bytes32", "bytes32"), List.of());

		settlementAbi.require("getRequest", b32,
				List.of("address", "address", "bytes32", "uint256", "uint64", "uint64", "uint8", "bytes32", "uint64"));
		settlementAbi.require("isReleaseSettled", b32, bool);
		settlementAbi.require("settleResearch", b32b32, List.of());
		log.debug("Contract ABIs match the adapter");
	}
}
