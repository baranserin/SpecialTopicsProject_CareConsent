package com.careconsent.gateway.chain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.ServerSocket;
import java.time.Duration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.web3j.protocol.Web3j;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/** The read adapter against a fake JSON-RPC node: decoding, block pinning and fail-closed behaviour. */
class ChainClientReadTest {

	static final String REGISTRY = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

	static final String CONSENT = "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512";

	static final String SETTLEMENT = "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0";

	static final Bytes32 GRANT = Bytes32.fromHex("0x" + "aa".repeat(32));

	/** cast abi-encode of a ConsentGrant: #2 → #3, Treatment, scope 0x22…, granted 1767225600, expires 1769817600. */
	static final String GRANT_STRUCT = "0x0000000000000000000000003c44cdddb6a900fa2b585dd299e03d12fa4293bc"
			+ "00000000000000000000000090f79bf6eb2c4f870365e785982e1f101e93b906"
			+ "0000000000000000000000000000000000000000000000000000000000000001" + "22".repeat(32)
			+ "000000000000000000000000000000000000000000000000000000006955b900"
			+ "00000000000000000000000000000000000000000000000000000000697d4600" + "00".repeat(32) + "00".repeat(32);

	private FakeEvmNode node;

	private Web3j web3j;

	@BeforeEach
	void start() throws IOException {
		node = new FakeEvmNode();
	}

	@AfterEach
	void stop() {
		if (web3j != null) {
			web3j.shutdown();
		}
		node.close();
	}

	ChainClient client(String rpcUrl, String registry, String consent, String settlement) {
		CareConsentProperties properties = new CareConsentProperties(new CareConsentProperties.Chain(rpcUrl, 31337,
				registry, consent, settlement, null, Duration.ofSeconds(2), Duration.ofSeconds(2), Duration.ofMillis(20)),
				null, null, null);
		web3j = new ChainConfig().web3j(properties);
		return new ChainClient(properties, web3j);
	}

	ChainClient client() {
		return client(node.url(), REGISTRY, CONSENT, SETTLEMENT);
	}

	@Test
	void nowIsTheLatestBlockTimestampAndEveryReadIsPinnedToThatBlock() {
		node.handlers.put("eth_call", params -> FakeEvmNode.Answer.result(GRANT_STRUCT));
		ChainSnapshot snapshot = client().snapshot();

		assertThat(snapshot.now()).isEqualTo(new ChainTime(42, 1767225600L));
		ConsentGrant grant = snapshot.getGrant(GRANT).orElseThrow();

		assertThat(grant.owner()).isEqualTo(EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"));
		assertThat(grant.grantee()).isEqualTo(EvmAddress.of("0x90F79bf6EB2c4f870365E785982E1f101E93b906"));
		assertThat(grant.purpose()).isEqualTo(Purpose.TREATMENT);
		assertThat(grant.scopeCommitment()).isEqualTo(Bytes32.fromHex("0x" + "22".repeat(32)));
		assertThat(grant.expiresAt()).isEqualTo(1769817600L);
		assertThat(grant.statusAt(snapshot.now().timestamp())).isEqualTo(GrantStatus.ACTIVE);
		assertThat(grant.statusAt(1769817600L)).as("now == expiresAt is already expired").isEqualTo(GrantStatus.EXPIRED);

		var call = node.requests("eth_call").get(0).path("params");
		assertThat(call.get(0).path("to").asString()).isEqualToIgnoringCase(CONSENT);
		assertThat(call.get(0).path("data").asString()).startsWith(ContractAbi.load("ConsentManager").function("getGrant").selector());
		assertThat(call.get(1).asString()).as("block of the snapshot, not 'latest'").isEqualTo("0x2a");
	}

	@Test
	void aMissingGrantIsEmptyButOtherRevertsPropagateWithTheirName() {
		node.handlers.put("eth_call", params -> FakeEvmNode.Answer.error(3, "execution reverted",
				"0x90750d19" + "aa".repeat(32)));
		assertThat(client().snapshot().getGrant(GRANT)).isEmpty();

		node.handlers.put("eth_call", params -> FakeEvmNode.Answer.error(3, "execution reverted",
				"0x27633625" + "aa".repeat(32)));
		assertThatThrownBy(() -> client().snapshot().getGrant(GRANT))
				.isInstanceOfSatisfying(ChainRevertException.class, ex -> {
					assertThat(ex.errorName()).isEqualTo("GrantIsRevoked");
					assertThat(ex.getMessage()).doesNotContain("aaaaaaaa");
				});
	}

	@Test
	void anotherChainIdFailsClosedBeforeAnyContractCall() {
		node.handlers.put("eth_chainId", params -> FakeEvmNode.Answer.result("0x1"));
		assertThatThrownBy(() -> client().snapshot())
				.isInstanceOf(ChainUnavailableException.class).hasMessageContaining("chain id");
		assertThat(node.requests("eth_call")).isEmpty();
	}

	@Test
	void anUnreachableNodeIsUnavailable() throws IOException {
		int closedPort;
		try (ServerSocket socket = new ServerSocket(0)) {
			closedPort = socket.getLocalPort();
		}
		ChainClient client = client("http://127.0.0.1:" + closedPort, REGISTRY, CONSENT, SETTLEMENT);
		assertThatThrownBy(client::snapshot).isInstanceOf(ChainUnavailableException.class);
	}

	@Test
	void aNodeErrorThatIsNotARevertIsUnavailable() {
		node.handlers.put("eth_call", params -> FakeEvmNode.Answer.error(-32000, "header not found", null));
		assertThatThrownBy(() -> client().snapshot().releaseExists(GRANT)).isInstanceOf(ChainUnavailableException.class);
	}

	@Test
	void noContractAtTheAddressIsUnavailableNotFalse() {
		node.handlers.put("eth_call", params -> FakeEvmNode.Answer.result("0x"));
		assertThatThrownBy(() -> client().snapshot().versionExists(GRANT)).isInstanceOf(ChainUnavailableException.class);
	}

	@Test
	void missingOrMalformedAddressesFailClosedWithoutContactingTheNode() {
		assertThatThrownBy(() -> client(node.url(), "", CONSENT, SETTLEMENT).snapshot())
				.isInstanceOf(ChainUnavailableException.class).hasMessageContaining("RecordRegistry");
		assertThatThrownBy(() -> client(node.url(), REGISTRY, "0x1234", SETTLEMENT).snapshot())
				.isInstanceOf(ChainUnavailableException.class).hasMessageContaining("ConsentManager");
		assertThat(node.requests).isEmpty();
	}
}
