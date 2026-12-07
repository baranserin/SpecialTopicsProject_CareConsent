package com.careconsent.gateway.chain;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;

import org.web3j.abi.datatypes.Type;
import org.web3j.crypto.Credentials;
import org.web3j.protocol.Web3j;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The local Anvil chain for tests tagged {@code chain}: a real {@link ChainClient} plus the helpers a
 * test needs to play the patient, clinician and researcher wallets and to move block time.
 *
 * <p>Expects Anvil on {@code CC_CHAIN_RPC_URL} (default 127.0.0.1:8545) with the contracts deployed by
 * {@code scripts/chain/deploy-local.sh}. Every instance takes an {@code evm_snapshot} when it opens and
 * reverts to it on {@link #close()}, so tests leave no grants or versions behind on the shared dev chain.
 *
 * <p>The private keys below are Anvil's public development keys. Wallet keys appear only in test code;
 * the gateway itself never holds any key but its own signer.
 */
public final class AnvilTestChain implements AutoCloseable {

	public static final String RPC = env("CC_CHAIN_RPC_URL", "http://127.0.0.1:8545");

	static final String REGISTRY = env("CC_RECORD_REGISTRY_ADDRESS", "0x5FbDB2315678afecb367f032d93F642f64180aa3");

	static final String CONSENT = env("CC_CONSENT_MANAGER_ADDRESS", "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512");

	static final String SETTLEMENT = env("CC_RESEARCH_SETTLEMENT_ADDRESS", "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0");

	static final String GATEWAY_KEY = env("CC_GATEWAY_PRIVATE_KEY",
			"0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

	/** Anvil #2, #3, #4: the synthetic patient, clinician and researcher wallets of contract-interface.md §6. */
	public static final String PATIENT_KEY = "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a";

	public static final String CLINICIAN_KEY = "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6";

	public static final String RESEARCHER_KEY = "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a";

	public static final EvmAddress PATIENT = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");

	public static final EvmAddress CLINICIAN = EvmAddress.of("0x90F79bf6EB2c4f870365E785982E1f101E93b906");

	public static final EvmAddress RESEARCHER = EvmAddress.of("0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65");

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private static final SecureRandom RANDOM = new SecureRandom();

	private static final AtomicLong IDS = new AtomicLong();

	private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();

	private final Web3j web3j;

	private final ChainRpc rpc;

	public final ChainClient client;

	/** Latest block when this instance opened; everything after it was produced by the test. */
	public final long startBlock;

	private final String snapshotId;

	public AnvilTestChain() {
		CareConsentProperties properties = new CareConsentProperties(new CareConsentProperties.Chain(RPC, 31337, REGISTRY,
				CONSENT, SETTLEMENT, GATEWAY_KEY, Duration.ofSeconds(5), Duration.ofSeconds(20), Duration.ofMillis(50)),
				null, null, null);
		web3j = new ChainConfig().web3j(properties);
		client = new ChainClient(properties, web3j);
		rpc = new ChainRpc(web3j, 31337, new RevertDecoder(ContractAbi.load(ChainClient.RECORD_REGISTRY),
				ContractAbi.load(ChainClient.CONSENT_MANAGER), ContractAbi.load(ChainClient.RESEARCH_SETTLEMENT)));
		snapshotId = raw("evm_snapshot").asString();
		startBlock = client.now().blockNumber();
	}

	private static String env(String name, String fallback) {
		String value = System.getenv(name);
		return value == null || value.isBlank() ? fallback : value;
	}

	/** A fresh random non-zero bytes32 (opaque test identifier). */
	public static Bytes32 randomId() {
		byte[] bytes = new byte[32];
		RANDOM.nextBytes(bytes);
		bytes[0] = (byte) (IDS.incrementAndGet() | 0x01);
		return Bytes32.of(bytes);
	}

	/** Sends a transaction from a wallet (test only) and waits for it to be mined with status 1. */
	public ConfirmedTransaction sendAs(String walletKey, String contract, String function, Type... args) {
		ChainClient.Contract target = switch (contract) {
			case ChainClient.RECORD_REGISTRY -> client.contracts().registry();
			case ChainClient.CONSENT_MANAGER -> client.contracts().consent();
			case ChainClient.RESEARCH_SETTLEMENT -> client.contracts().settlement();
			default -> throw new IllegalArgumentException(contract);
		};
		String data = target.abi().encode(function, List.of(args));
		return rpc.transact(contract + "." + function, Credentials.create(walletKey), target.address(), data,
				Duration.ofSeconds(20), Duration.ofMillis(50));
	}

	/** The patient's wallet registers a version ({@code RecordRegistry.registerVersion}). */
	public ConfirmedTransaction registerVersion(String walletKey, Bytes32 versionId, Bytes32 digest, Bytes32 replaces) {
		return sendAs(walletKey, ChainClient.RECORD_REGISTRY, "registerVersion", AbiValues.bytes32(versionId),
				AbiValues.bytes32(digest), AbiValues.bytes32(replaces));
	}

	/** The patient's wallet signs a grant ({@code ConsentManager.grantAccess}). */
	public ConfirmedTransaction grantAccess(String walletKey, Bytes32 grantId, EvmAddress grantee, Purpose purpose,
			Bytes32 scopeCommitment, long expiresAt) {
		return sendAs(walletKey, ChainClient.CONSENT_MANAGER, "grantAccess", AbiValues.bytes32(grantId),
				AbiValues.address(grantee), AbiValues.purpose(purpose), AbiValues.bytes32(scopeCommitment),
				new org.web3j.abi.datatypes.generated.Uint64(expiresAt));
	}

	/** The patient's wallet revokes a grant ({@code ConsentManager.revokeGrant}). */
	public ConfirmedTransaction revokeGrant(String walletKey, Bytes32 grantId) {
		return sendAs(walletKey, ChainClient.CONSENT_MANAGER, "revokeGrant", AbiValues.bytes32(grantId));
	}

	/** The settlement admin (Anvil #0, the deployer) mints test credits ({@code mintTestCredits}). */
	public ConfirmedTransaction mintTestCredits(String adminKey, EvmAddress account, long amount) {
		return sendAs(adminKey, ChainClient.RESEARCH_SETTLEMENT, "mintTestCredits", AbiValues.address(account),
				new org.web3j.abi.datatypes.generated.Uint256(amount));
	}

	/** The researcher's wallet funds a request ({@code ResearchSettlement.fundResearchRequest}). */
	public ConfirmedTransaction fundResearchRequest(String walletKey, Bytes32 requestId, EvmAddress patient,
			Bytes32 scopeCommitment, long fee, long expiresAt) {
		return sendAs(walletKey, ChainClient.RESEARCH_SETTLEMENT, "fundResearchRequest", AbiValues.bytes32(requestId),
				AbiValues.address(patient), AbiValues.bytes32(scopeCommitment), new org.web3j.abi.datatypes.generated.Uint256(fee),
				new org.web3j.abi.datatypes.generated.Uint64(expiresAt));
	}

	/** Gives a throwaway test wallet 100 ETH of Anvil gas money ({@code anvil_setBalance}). */
	public void fund(EvmAddress wallet) {
		raw("anvil_setBalance", wallet.value(), "0x56bc75e2d63100000");
	}

	/** Mines one block whose timestamp is exactly {@code timestamp}. */
	public void mineAt(long timestamp) {
		raw("evm_setNextBlockTimestamp", timestamp);
		raw("evm_mine");
	}

	/**
	 * Everything the test put on chain: the input of every transaction and the data and topics of every
	 * log since {@link #startBlock}, lowercase hex without {@code 0x}.
	 */
	public List<String> chainDataSinceStart() {
		List<String> data = new ArrayList<>();
		long latest = client.now().blockNumber();
		for (long n = startBlock + 1; n <= latest; n++) {
			JsonNode block = raw("eth_getBlockByNumber", "0x" + Long.toHexString(n), true);
			for (JsonNode tx : block.path("transactions")) {
				data.add(strip(tx.path("input").asString()));
			}
		}
		JsonNode logs = raw("eth_getLogs", Map.of("fromBlock", "0x" + Long.toHexString(startBlock + 1), "toBlock", "latest"));
		for (JsonNode log : logs) {
			data.add(strip(log.path("data").asString()));
			for (JsonNode topic : log.path("topics")) {
				data.add(strip(topic.asString()));
			}
		}
		return data;
	}

	private static String strip(String hex) {
		return hex.startsWith("0x") ? hex.substring(2).toLowerCase() : hex.toLowerCase();
	}

	/** A raw JSON-RPC call to Anvil (test only). */
	public JsonNode raw(String method, Object... params) {
		try {
			String body = JSON.writeValueAsString(Map.of("jsonrpc", "2.0", "id", 1, "method", method, "params", List.of(params)));
			HttpResponse<String> response = http.send(HttpRequest.newBuilder(URI.create(RPC))
					.header("Content-Type", "application/json").timeout(Duration.ofSeconds(5))
					.POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
			JsonNode json = JSON.readTree(response.body());
			if (json.has("error")) {
				throw new IllegalStateException(method + " failed: " + json.get("error"));
			}
			return json.path("result");
		}
		catch (IOException ex) {
			throw new IllegalStateException("Anvil is not reachable at " + RPC + "; start it and run scripts/chain/deploy-local.sh", ex);
		}
		catch (InterruptedException ex) {
			Thread.currentThread().interrupt();
			throw new IllegalStateException(ex);
		}
	}

	@Override
	public void close() {
		try {
			raw("evm_revert", snapshotId);
		}
		finally {
			web3j.shutdown();
		}
	}
}
