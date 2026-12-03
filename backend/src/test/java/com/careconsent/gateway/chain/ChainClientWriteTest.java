package com.careconsent.gateway.chain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.web3j.crypto.Hash;
import org.web3j.crypto.RawTransaction;
import org.web3j.crypto.SignedRawTransaction;
import org.web3j.crypto.TransactionDecoder;
import org.web3j.protocol.Web3j;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * The gateway's two transactions against a fake node: simulate first, sign locally for chain 31337,
 * and report success only for a mined receipt with status 1.
 */
class ChainClientWriteTest {

	/** Anvil account #1: the public development key of the allowlisted gateway signer. */
	static final String GATEWAY_KEY = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";

	static final EvmAddress GATEWAY = EvmAddress.of("0x70997970C51812dc3A010C7d01b50e0d17dc79C8");

	static final EvmAddress CLINICIAN = EvmAddress.of("0x90F79bf6EB2c4f870365E785982E1f101E93b906");

	static final Bytes32 RELEASE = Bytes32.fromHex("0x" + "01".repeat(32));

	static final Bytes32 GRANT = Bytes32.fromHex("0x" + "02".repeat(32));

	static final Bytes32 SCOPE = Bytes32.fromHex("0x" + "03".repeat(32));

	static final Bytes32 RECEIPT = Bytes32.fromHex("0x" + "04".repeat(32));

	private FakeEvmNode node;

	private Web3j web3j;

	private final AtomicReference<String> sentHash = new AtomicReference<>();

	/** Receipt the fake returns once a transaction was sent; null = not mined yet. */
	private final AtomicReference<String> receiptStatus = new AtomicReference<>("0x1");

	@BeforeEach
	void start() throws IOException {
		node = new FakeEvmNode();
		node.handlers.put("eth_call", params -> FakeEvmNode.Answer.result("0x"));
		node.handlers.put("eth_estimateGas", params -> FakeEvmNode.Answer.result("0x186a0"));
		node.handlers.put("eth_gasPrice", params -> FakeEvmNode.Answer.result("0x3b9aca00"));
		node.handlers.put("eth_getTransactionCount", params -> FakeEvmNode.Answer.result("0x7"));
		node.handlers.put("eth_sendRawTransaction", params -> {
			String hash = Hash.sha3(params.get(0).asString());
			sentHash.set(hash);
			return FakeEvmNode.Answer.result(hash);
		});
		node.handlers.put("eth_getTransactionReceipt", params -> {
			if (sentHash.get() == null || receiptStatus.get() == null) {
				return FakeEvmNode.Answer.result(null);
			}
			Map<String, Object> receipt = new HashMap<>();
			receipt.put("transactionHash", sentHash.get());
			receipt.put("blockNumber", "0x2b");
			receipt.put("blockHash", "0x" + "cd".repeat(32));
			receipt.put("transactionIndex", "0x0");
			receipt.put("gasUsed", "0x5208");
			receipt.put("cumulativeGasUsed", "0x5208");
			receipt.put("status", receiptStatus.get());
			receipt.put("logs", List.of());
			return FakeEvmNode.Answer.result(receipt);
		});
	}

	@AfterEach
	void stop() {
		if (web3j != null) {
			web3j.shutdown();
		}
		node.close();
	}

	ChainClient client(String key, Duration receiptTimeout) {
		CareConsentProperties properties = new CareConsentProperties(new CareConsentProperties.Chain(node.url(), 31337,
				ChainClientReadTest.REGISTRY, ChainClientReadTest.CONSENT, ChainClientReadTest.SETTLEMENT, key,
				Duration.ofSeconds(2), receiptTimeout, Duration.ofMillis(20)), null, null, null);
		web3j = new ChainConfig().web3j(properties);
		return new ChainClient(properties, web3j);
	}

	ChainClient client() {
		return client(GATEWAY_KEY, Duration.ofSeconds(2));
	}

	@Test
	void recordReleaseIsSimulatedSignedForThisChainAndConfirmedByItsReceipt() throws Exception {
		ChainClient client = client();
		ConfirmedTransaction tx = client.recordRelease(RELEASE, GRANT, CLINICIAN, Purpose.TREATMENT, SCOPE, RECEIPT);

		assertThat(tx.blockNumber()).isEqualTo(43);
		assertThat(tx.transactionHash().toHex()).isEqualTo(sentHash.get());
		assertThat(client.gatewayAddress()).isEqualTo(GATEWAY);

		String expectedData = ContractAbi.load("ConsentManager").encode("recordRelease", List.of(AbiValues.bytes32(RELEASE),
				AbiValues.bytes32(GRANT), AbiValues.address(CLINICIAN), AbiValues.purpose(Purpose.TREATMENT),
				AbiValues.bytes32(SCOPE), AbiValues.bytes32(RECEIPT)));
		var simulation = node.requests("eth_call").get(0).path("params").get(0);
		assertThat(simulation.path("from").asString()).isEqualToIgnoringCase(GATEWAY.value());
		assertThat(simulation.path("data").asString()).isEqualTo(expectedData);

		RawTransaction raw = TransactionDecoder.decode(node.requests("eth_sendRawTransaction").get(0).path("params").get(0).asString());
		SignedRawTransaction signed = (SignedRawTransaction) raw;
		assertThat(signed.getFrom()).isEqualToIgnoringCase(GATEWAY.value());
		assertThat(signed.getChainId()).isEqualTo(31337L);
		assertThat(raw.getTo()).isEqualToIgnoringCase(ChainClientReadTest.CONSENT);
		assertThat(raw.getData()).isEqualTo(expectedData.substring(2));
		assertThat(raw.getGasLimit().longValue()).as("estimate + 20 %").isEqualTo(120_000L);
	}

	@Test
	void aRevertingSimulationSendsNothing() {
		node.handlers.put("eth_call", params -> FakeEvmNode.Answer.error(3, "execution reverted",
				"0x27633625" + "02".repeat(32)));
		assertThatThrownBy(() -> client().recordRelease(RELEASE, GRANT, CLINICIAN, Purpose.TREATMENT, SCOPE, RECEIPT))
				.isInstanceOfSatisfying(ChainRevertException.class, ex -> {
					assertThat(ex.operation()).isEqualTo("ConsentManager.recordRelease");
					assertThat(ex.errorName()).isEqualTo("GrantIsRevoked");
				});
		assertThat(node.requests("eth_sendRawTransaction")).isEmpty();
	}

	@Test
	void aFailedReceiptIsReplayedToNameTheError() {
		receiptStatus.set("0x0");
		// Simulation passes; the replay at the block before inclusion reverts (the grant expired in between).
		node.handlers.put("eth_call", params -> "latest".equals(params.get(1).asString())
				? FakeEvmNode.Answer.result("0x")
				: FakeEvmNode.Answer.error(3, "execution reverted", "0x3968f4bd" + "02".repeat(32)));
		assertThatThrownBy(() -> client().settleResearch(GRANT, RELEASE))
				.isInstanceOfSatisfying(ChainRevertException.class, ex -> {
					assertThat(ex.operation()).isEqualTo("ResearchSettlement.settleResearch");
					assertThat(ex.errorName()).isEqualTo("GrantIsExpired");
				});
		assertThat(node.requests("eth_call").get(1).path("params").get(1).asString()).isEqualTo("0x2a");
	}

	@Test
	void aTransactionThatIsNotMinedInTimeIsUnavailable() {
		receiptStatus.set(null);
		assertThatThrownBy(() -> client(GATEWAY_KEY, Duration.ofMillis(200)).settleResearch(GRANT, RELEASE))
				.isInstanceOf(ChainUnavailableException.class).hasMessageContaining("not mined");
	}

	@Test
	void aMissingOrMalformedSignerKeyFailsClosedWithoutRevealingIt() {
		assertThatThrownBy(() -> client("", Duration.ofSeconds(1)).settleResearch(GRANT, RELEASE))
				.isInstanceOf(ChainUnavailableException.class).hasMessageContaining("not configured");
		assertThatThrownBy(() -> client("0xnot-a-key-0123", Duration.ofSeconds(1)).settleResearch(GRANT, RELEASE))
				.isInstanceOf(ChainUnavailableException.class).hasMessageContaining("malformed")
				.hasMessageNotContaining("not-a-key");
		assertThat(node.requests).isEmpty();
	}
}
