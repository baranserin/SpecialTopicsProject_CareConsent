package com.careconsent.gateway.chain;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.web3j.protocol.Web3j;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * The gateway's EVM adapter (web3j) for RecordRegistry, ConsentManager and ResearchSettlement.
 *
 * <p>Reads go through a {@link ChainSnapshot} pinned to the latest confirmed block. Function
 * definitions come from {@code contracts/abi}; at startup the adapter checks that every function it uses
 * still has the signature it expects, and refuses to start otherwise.
 *
 * <p>Starting the gateway never contacts the chain. If the contract addresses are not configured, or
 * the node is down or on another chain id, each call fails closed with {@link ChainUnavailableException}.
 */
@Component
public class ChainClient {

	private static final Logger log = LoggerFactory.getLogger(ChainClient.class);

	static final String RECORD_REGISTRY = "RecordRegistry";

	static final String CONSENT_MANAGER = "ConsentManager";

	static final String RESEARCH_SETTLEMENT = "ResearchSettlement";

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

	/** The latest confirmed block's number and timestamp. */
	public ChainTime now() {
		return rpc.latestBlock();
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
		consentAbi.require("authorizedGateways", List.of("address"), bool);

		settlementAbi.require("getRequest", b32,
				List.of("address", "address", "bytes32", "uint256", "uint64", "uint64", "uint8", "bytes32", "uint64"));
		settlementAbi.require("isReleaseSettled", b32, bool);
		log.debug("Contract ABIs match the adapter");
	}
}
