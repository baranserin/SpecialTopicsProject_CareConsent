package com.careconsent.gateway.release;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.math.BigInteger;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.web3j.abi.FunctionEncoder;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Function;
import org.web3j.crypto.Hash;
import org.web3j.utils.Numeric;

import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;
import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.auth.SessionStore;
import com.careconsent.gateway.chain.AnvilTestChain;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.release.ReleasePipeline.Stage;
import com.careconsent.gateway.semantic.HealthRecordImporter;
import com.careconsent.gateway.semantic.HealthRecordImporter.ImportedVersion;
import com.careconsent.gateway.storage.FakeKuboNode;
import com.jayway.jsonpath.JsonPath;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * S12 real-Anvil integration verification (TC-ERR-001 F06, TC-ERR-002, TC-ERR-003 / H07):
 * exercises the real Spring Boot HTTP server, real {@code ChainClient}, real deployed Solidity contracts on
 * Anvil, and a toggleable local RPC proxy so only the gateway's chain link is severed while Anvil retains its
 * exact state. Off by default; run with {@code -Dgroups=chain -DexcludedGroups=} against a running Anvil with
 * contracts deployed via {@code scripts/chain/deploy-local.*}.
 */
@Tag("chain")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(ChainOutageAndRetryIntegrationTest.TestConfig.class)
class ChainOutageAndRetryIntegrationTest {

	static final Path REPO = Path.of("..").toAbsolutePath().normalize();

	static final JsonMapper JSON = JsonMapper.builder().build();

	static final String DEPLOYER_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

	static final String REGISTRY = env("CC_RECORD_REGISTRY_ADDRESS", "0x5FbDB2315678afecb367f032d93F642f64180aa3");

	static final String CONSENT = env("CC_CONSENT_MANAGER_ADDRESS", "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512");

	static final String SETTLEMENT = env("CC_RESEARCH_SETTLEMENT_ADDRESS", "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0");

	static final String GATEWAY_KEY = env("CC_GATEWAY_PRIVATE_KEY",
			"0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

	static final String RELEASE_RECORDED_TOPIC = Hash
			.sha3String("ReleaseRecorded(bytes32,bytes32,address,uint8,bytes32,address,uint64)");

	static final String RESEARCH_SETTLED_TOPIC = Hash
			.sha3String("ResearchSettled(bytes32,bytes32,bytes32,address,address,uint256,address,uint64)");

	static final String FIXTURE_END = "2026-12-01T00:00:00Z";

	static final FakeKuboNode NODE_A = startNode();

	static final FakeKuboNode NODE_B = startNode();

	static final ToggleableRpcProxy PROXY = startProxy();

	static final MeasuringTransmitter TRANSMITTER = new MeasuringTransmitter();

	@TestConfiguration
	static class TestConfig {

		@Bean
		@Primary
		ResponseTransmitter measuringTransmitter() {
			return TRANSMITTER;
		}
	}

	/**
	 * Local HTTP reverse proxy in front of Anvil so the test can drop ONLY the gateway's RPC link without
	 * restarting or resetting Anvil.
	 */
	static final class ToggleableRpcProxy implements AutoCloseable {

		private final HttpServer server;

		private final HttpClient upstream = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

		private final URI target = URI.create(AnvilTestChain.RPC);

		private final AtomicBoolean severed = new AtomicBoolean(false);

		ToggleableRpcProxy() throws IOException {
			server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
			server.setExecutor(Executors.newCachedThreadPool());
			server.createContext("/", this::handle);
			server.start();
		}

		String url() {
			return "http://127.0.0.1:" + server.getAddress().getPort();
		}

		void sever() {
			severed.set(true);
		}

		void restore() {
			severed.set(false);
		}

		private void handle(HttpExchange exchange) throws IOException {
			if (severed.get()) {
				exchange.close();
				return;
			}
			byte[] reqBody = exchange.getRequestBody().readAllBytes();
			try {
				HttpResponse<byte[]> resp = upstream.send(
						HttpRequest.newBuilder(target)
								.header("Content-Type", "application/json")
								.timeout(Duration.ofSeconds(10))
								.POST(HttpRequest.BodyPublishers.ofByteArray(reqBody))
								.build(),
						HttpResponse.BodyHandlers.ofByteArray());
				byte[] respBody = resp.body();
				exchange.getResponseHeaders().set("Content-Type", "application/json");
				exchange.sendResponseHeaders(resp.statusCode(), respBody.length);
				try (OutputStream out = exchange.getResponseBody()) {
					out.write(respBody);
				}
			}
			catch (InterruptedException ex) {
				Thread.currentThread().interrupt();
				exchange.close();
			}
		}

		@Override
		public void close() {
			server.stop(0);
		}
	}

	/** Records write attempts and bytes written before injecting a post-first-byte transport failure. */
	static final class MeasuringTransmitter extends ResponseTransmitter {

		volatile boolean breakAfterFirstBytes;

		final AtomicInteger writeAttempts = new AtomicInteger();

		final AtomicLong bytesWrittenBeforeBreak = new AtomicLong();

		void reset() {
			breakAfterFirstBytes = false;
			writeAttempts.set(0);
			bytesWrittenBeforeBreak.set(0);
		}

		@Override
		protected void write(OutputStream out, byte[] bytes) throws IOException {
			writeAttempts.incrementAndGet();
			if (breakAfterFirstBytes) {
				int partial = Math.min(16, bytes.length);
				out.write(bytes, 0, partial);
				out.flush();
				bytesWrittenBeforeBreak.addAndGet(partial);
				throw new IOException("controlled transport interruption after " + partial + " bytes");
			}
			out.write(bytes);
		}
	}

	static FakeKuboNode startNode() {
		try {
			FakeKuboNode node = new FakeKuboNode();
			Runtime.getRuntime().addShutdownHook(new Thread(node::close));
			return node;
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	static ToggleableRpcProxy startProxy() {
		try {
			ToggleableRpcProxy proxy = new ToggleableRpcProxy();
			Runtime.getRuntime().addShutdownHook(new Thread(proxy::close));
			return proxy;
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	static String env(String name, String fallback) {
		String value = System.getenv(name);
		return value == null || value.isBlank() ? fallback : value;
	}

	@DynamicPropertySource
	static void configure(DynamicPropertyRegistry registry) throws IOException {
		Path kekDir = Files.createTempDirectory("cc-chain-outage");
		registry.add("spring.datasource.url", () -> "jdbc:h2:mem:chain-outage-retry;DB_CLOSE_DELAY=-1");
		registry.add("careconsent.keys.kek-path", () -> kekDir.resolve("test.kek").toString());
		registry.add("careconsent.keys.generate-if-missing", () -> "true");
		registry.add("careconsent.ipfs.node-a-api-url", NODE_A::apiUrl);
		registry.add("careconsent.ipfs.node-b-api-url", NODE_B::apiUrl);
		registry.add("careconsent.chain.rpc-url", PROXY::url);
		registry.add("careconsent.chain.chain-id", () -> "31337");
		registry.add("careconsent.chain.record-registry-address", () -> REGISTRY);
		registry.add("careconsent.chain.consent-manager-address", () -> CONSENT);
		registry.add("careconsent.chain.research-settlement-address", () -> SETTLEMENT);
		registry.add("careconsent.chain.gateway-private-key", () -> GATEWAY_KEY);
		registry.add("careconsent.chain.request-timeout", () -> "3s");
		registry.add("careconsent.chain.receipt-timeout", () -> "10s");
		registry.add("careconsent.chain.poll-interval", () -> "50ms");
		registry.add("careconsent.auth.roles[" + AnvilTestChain.PATIENT.value() + "]", () -> "patient");
		registry.add("careconsent.auth.roles[" + AnvilTestChain.CLINICIAN.value() + "]", () -> "clinician");
		registry.add("careconsent.auth.roles[" + AnvilTestChain.RESEARCHER.value() + "]", () -> "researcher");
	}

	@LocalServerPort
	int port;

	@Autowired
	SessionStore sessions;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	HealthRecordImporter importer;

	@Autowired
	ReleasePipeline pipeline;

	final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

	AnvilTestChain chain;

	final Map<String, Bytes32> versions = new HashMap<>();

	@BeforeEach
	void setUp() throws Exception {
		PROXY.restore();
		TRANSMITTER.reset();
		pipeline.setBeforeRecheck(null);
		pipeline.setStageListener(null);
		for (String table : List.of("release_receipt", "access_request", "research_terms", "scope_manifest",
				"patient_binding", "import_batch")) {
			jdbc.sql("DELETE FROM " + table).update();
		}
		jdbc.sql("UPDATE storage_manifest SET replaces_version_id = NULL").update();
		jdbc.sql("DELETE FROM storage_manifest").update();
		versions.clear();
		chain = new AnvilTestChain();
		JsonNode p01 = JSON.readTree(Files.readString(REPO.resolve("semantic/fixtures/valid/p01.fhir.json")));
		for (ImportedVersion v : importer.importBundle(AnvilTestChain.PATIENT, p01)) {
			String label = "P01/" + v.sourceResource().substring(v.sourceResource().indexOf('/') + 1);
			versions.put(label, v.versionId());
			chain.registerVersion(AnvilTestChain.PATIENT_KEY, v.versionId(), v.ciphertextDigest(), Bytes32.ZERO);
		}
	}

	@AfterEach
	void tearDown() {
		PROXY.restore();
		TRANSMITTER.reset();
		pipeline.setBeforeRecheck(null);
		pipeline.setStageListener(null);
		if (chain != null) {
			chain.close();
		}
	}

	// --- S12 Step 1.2: Real RPC outage and recovery --------------------------------------------------

	@Test
	@DisplayName("TC-ERR-001 F06 & TC-ERR-002 (real Anvil): RPC outage fails closed 503; valid retry succeeds once; revoked retry returns 403")
	void rpcOutageFailsClosedAndRecoversWithFreshConsentCheck() throws Exception {
		List<Bytes32> scope = List.of(versions.get("P01/ms01"), versions.get("P01/ms04"), versions.get("P01/ms05"));
		Bytes32 grantId = createGrant(AnvilTestChain.CLINICIAN, Purpose.TREATMENT, scope);

		// 1. Baseline authorised clinical query succeeds against real Anvil.
		HttpResponse<String> baseline = postQuery("T1", grantId);
		assertThat(baseline.statusCode()).isEqualTo(200);
		assertThat(JsonPath.<String>read(baseline.body(), "$.code")).isEqualTo("OK");
		assertThat(JsonPath.<List<Object>>read(baseline.body(), "$.rows")).hasSize(2);
		String baselineReleaseId = JsonPath.read(baseline.body(), "$.releaseId");
		assertThat(receiptRows()).isEqualTo(1);
		assertThat(releaseRecordedEvents()).isEqualTo(1);

		// 2. Sever ONLY the gateway's RPC proxy; Anvil remains running with intact state.
		PROXY.sever();
		HttpResponse<String> duringOutage = postQuery("T1", grantId);
		assertThat(duringOutage.statusCode()).isEqualTo(503);
		assertThat(JsonPath.<String>read(duringOutage.body(), "$.code")).isEqualTo("UNAVAILABLE");
		assertThat(duringOutage.body()).doesNotContain("\"rows\"", "Nitrofurantoin", "Ciprofloxacin");
		assertThat(receiptRows()).isEqualTo(1);

		// 3. Restore RPC proxy and verify zero events were emitted during outage.
		PROXY.restore();
		assertThat(releaseRecordedEvents()).isEqualTo(1);

		// 4. Retry with valid grant succeeds with a NEW releaseId, +1 receipt, +1 chain event.
		HttpResponse<String> recovered = postQuery("T1", grantId);
		assertThat(recovered.statusCode()).isEqualTo(200);
		assertThat(JsonPath.<String>read(recovered.body(), "$.code")).isEqualTo("OK");
		String recoveredReleaseId = JsonPath.read(recovered.body(), "$.releaseId");
		assertThat(recoveredReleaseId).isNotEqualTo(baselineReleaseId);
		assertThat(receiptRows()).isEqualTo(2);
		assertThat(releaseRecordedEvents()).isEqualTo(2);

		// 5. Second outage: sever proxy, revoke grant directly on real Anvil, restore proxy, retry -> 403 DENIED.
		PROXY.sever();
		HttpResponse<String> secondOutage = postQuery("T1", grantId);
		assertThat(secondOutage.statusCode()).isEqualTo(503);
		assertThat(JsonPath.<String>read(secondOutage.body(), "$.code")).isEqualTo("UNAVAILABLE");

		chain.revokeGrant(AnvilTestChain.PATIENT_KEY, grantId);
		PROXY.restore();

		HttpResponse<String> afterRevoke = postQuery("T1", grantId);
		assertThat(afterRevoke.statusCode()).isEqualTo(403);
		assertThat(JsonPath.<String>read(afterRevoke.body(), "$.code")).isEqualTo("DENIED");
		assertThat(afterRevoke.body()).doesNotContain("\"rows\"", "Nitrofurantoin", "Ciprofloxacin");
		assertThat(receiptRows()).isEqualTo(2);
		assertThat(releaseRecordedEvents()).isEqualTo(2);
	}

	// --- S12 Step 1.3: Same releaseId settlement reconciliation on real Anvil ------------------------

	@Test
	@DisplayName("TC-ERR-002 (real Anvil): repeating settlement for same releaseId pays zero extra credits; settled request rejects re-export")
	void sameReleaseIdSettlementRetryIsIdempotentAndSettledRequestRejectsReExport() throws Exception {
		Bytes32 ms04 = versions.get("P01/ms04");
		List<Bytes32> scope = List.of(ms04);
		long fee = 10L;
		chain.mintTestCredits(DEPLOYER_KEY, AnvilTestChain.RESEARCHER, 50L);
		Bytes32 requestId = fundResearchOnChain(scope, fee, "Real Anvil settlement idempotency study",
				List.of("effectivePeriod", "medicationCodeableConcept", "status"));
		Bytes32 grantId = createGrant(AnvilTestChain.RESEARCHER, Purpose.RESEARCH, scope);

		BigInteger patientBefore = creditBalance(AnvilTestChain.PATIENT);
		assertThat(researchSettledEvents()).isZero();

		// First export anchors release and settles once on real ResearchSettlement AFTER the response flushes (K4).
		HttpResponse<String> exportResp = postResearchExport(requestId, grantId);
		assertThat(exportResp.statusCode()).isEqualTo(200);
		String releaseId = JsonPath.read(exportResp.body(), "$.releaseId");
		Bytes32 releaseBytes = Bytes32.fromHex(releaseId);
		long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
		while (!chain.client.isReleaseSettled(releaseBytes) && System.nanoTime() < deadline) {
			Thread.sleep(50);
		}
		assertThat(chain.client.isReleaseSettled(releaseBytes)).isTrue();
		assertThat(creditBalance(AnvilTestChain.PATIENT)).isEqualTo(patientBefore.add(BigInteger.valueOf(fee)));
		assertThat(researchSettledEvents()).isEqualTo(1);
		assertThat(releaseRecordedEvents()).isEqualTo(1);

		// Repeat settlement check with the EXACT same releaseId: balance delta = 0, new event count = 0.
		HttpResponse<String> retrySettle = postSettlementRetry(releaseId);
		assertThat(retrySettle.statusCode()).isEqualTo(200);
		assertThat(JsonPath.<String>read(retrySettle.body(), "$.settlement")).isEqualTo("settled");
		assertThat(JsonPath.<String>read(retrySettle.body(), "$.releaseId")).isEqualTo(releaseId);
		assertThat(creditBalance(AnvilTestChain.PATIENT)).isEqualTo(patientBefore.add(BigInteger.valueOf(fee)));
		assertThat(researchSettledEvents()).isEqualTo(1);

		// Re-exporting the already-settled request is refused with 403 DENIED and zero new chain events.
		HttpResponse<String> reExport = postResearchExport(requestId, grantId);
		assertThat(reExport.statusCode()).isEqualTo(403);
		assertThat(JsonPath.<String>read(reExport.body(), "$.code")).isEqualTo("DENIED");
		assertThat(reExport.body()).doesNotContain("\"records\"");
		assertThat(creditBalance(AnvilTestChain.PATIENT)).isEqualTo(patientBefore.add(BigInteger.valueOf(fee)));
		assertThat(releaseRecordedEvents()).isEqualTo(1);
		assertThat(researchSettledEvents()).isEqualTo(1);
	}

	// --- S12 Step 1.4: Pre-anchor failure control + post-anchor transmission interruption ------------

	@Test
	@DisplayName("TC-ERR-003 & H07 (real Anvil): pre-anchor failure sends zero bytes/payment; post-anchor interruption yields verified delivery-unconfirmed and withholds settlement")
	void preAnchorFailureSendsZeroBytesAndPostAnchorInterruptionRecordsDeliveryUnconfirmed() throws Exception {
		Bytes32 ms04 = versions.get("P01/ms04");
		List<Bytes32> scope = List.of(ms04);
		Bytes32 treatmentGrant = createGrant(AnvilTestChain.CLINICIAN, Purpose.TREATMENT, scope);

		chain.mintTestCredits(DEPLOYER_KEY, AnvilTestChain.RESEARCHER, 50L);
		Bytes32 researchReq = fundResearchOnChain(scope, 10L, "Real Anvil interruption study",
				List.of("effectivePeriod", "medicationCodeableConcept", "status"));
		Bytes32 researchGrant = createGrant(AnvilTestChain.RESEARCHER, Purpose.RESEARCH, scope);
		BigInteger patientStart = creditBalance(AnvilTestChain.PATIENT);

		// Part A: Pre-anchor failure control (sever RPC right after RECHECKED, before recordRelease).
		pipeline.setStageListener(stage -> {
			if (stage == Stage.RECHECKED) {
				PROXY.sever();
			}
		});
		HttpResponse<String> preAnchorQuery = postQuery("T1", treatmentGrant);
		PROXY.restore();
		assertThat(preAnchorQuery.statusCode()).isEqualTo(503);
		assertThat(JsonPath.<String>read(preAnchorQuery.body(), "$.code")).isEqualTo("UNAVAILABLE");
		assertThat(TRANSMITTER.writeAttempts.get()).as("no clinical transmission started").isZero();
		assertThat(releaseRecordedEvents()).isZero();

		HttpResponse<String> preAnchorResearch = postResearchExport(researchReq, researchGrant);
		PROXY.restore();
		assertThat(preAnchorResearch.statusCode()).isEqualTo(503);
		assertThat(JsonPath.<String>read(preAnchorResearch.body(), "$.code")).isEqualTo("UNAVAILABLE");
		assertThat(TRANSMITTER.writeAttempts.get()).as("no research transmission started").isZero();
		assertThat(releaseRecordedEvents()).isZero();
		assertThat(researchSettledEvents()).isZero();
		assertThat(creditBalance(AnvilTestChain.PATIENT)).isEqualTo(patientStart);
		assertThat(chain.client.snapshot().getRequest(researchReq).orElseThrow().status())
				.isEqualTo(RequestStatus.FUNDED);

		pipeline.setStageListener(null);

		// Part B: Post-anchor interruption for clinical query (after real on-chain recordRelease confirms).
		TRANSMITTER.reset();
		TRANSMITTER.breakAfterFirstBytes = true;
		WireObservation queryWire = postRaw("/api/queries/T1", AnvilTestChain.CLINICIAN, Role.CLINICIAN,
				"{\"grantId\":\"" + treatmentGrant.toHex() + "\",\"patient\":\"" + AnvilTestChain.PATIENT.value()
						+ "\",\"windowEnd\":\"" + FIXTURE_END + "\"}");
		TRANSMITTER.breakAfterFirstBytes = false;

		assertThat(TRANSMITTER.writeAttempts.get()).isEqualTo(1);
		assertThat(TRANSMITTER.bytesWrittenBeforeBreak.get()).isEqualTo(16L);
		// Distinguish application-written bytes (16) from client wire-observed bytes (incomplete response).
		assertThat(queryWire.incomplete()).as("wire body must be incomplete after post-start break: %s", queryWire).isTrue();
		assertThat(queryWire.bytesReceived()).isGreaterThan(0).isLessThan(queryWire.declaredContentLength());
		assertThat(releaseRecordedEvents()).isEqualTo(1);

		String historyAfterQuery = getReceipts().body();
		List<Map<String, Object>> queryReceipts = JsonPath.read(historyAfterQuery, "$");
		assertThat(queryReceipts).hasSize(3); // 2 UNCONFIRMED from Part A + 1 ANCHORED from Part B
		Map<String, Object> interruptedQueryReceipt = queryReceipts.stream()
				.filter(r -> "verified".equals(r.get("verification")))
				.findFirst()
				.orElseThrow();
		assertThat(interruptedQueryReceipt.get("deliveryStatus")).isEqualTo("delivery-unconfirmed");
		byte[] queryEnc = Base64.getDecoder().decode((String) interruptedQueryReceipt.get("encryptedReceipt"));
		assertThat(Digests.sha256(queryEnc).toHex()).isEqualTo(interruptedQueryReceipt.get("receiptCommitment"));

		// Part C: Post-anchor interruption for research export -> verified receipt, delivery-unconfirmed, settlement WITHHELD.
		TRANSMITTER.reset();
		TRANSMITTER.breakAfterFirstBytes = true;
		WireObservation exportWire = postRaw("/api/research/exports", AnvilTestChain.RESEARCHER, Role.RESEARCHER,
				"{\"requestId\":\"" + researchReq.toHex() + "\",\"grantId\":\"" + researchGrant.toHex() + "\"}");
		TRANSMITTER.breakAfterFirstBytes = false;

		assertThat(TRANSMITTER.writeAttempts.get()).isEqualTo(1);
		assertThat(TRANSMITTER.bytesWrittenBeforeBreak.get()).isEqualTo(16L);
		assertThat(exportWire.incomplete()).as("wire body must be incomplete after post-start break: %s", exportWire).isTrue();
		assertThat(exportWire.bytesReceived()).isGreaterThan(0).isLessThan(exportWire.declaredContentLength());
		assertThat(releaseRecordedEvents()).isEqualTo(2);
		assertThat(researchSettledEvents()).isZero();
		assertThat(creditBalance(AnvilTestChain.PATIENT)).isEqualTo(patientStart);

		String historyAfterExport = getReceipts().body();
		List<Map<String, Object>> allReceipts = JsonPath.read(historyAfterExport, "$");
		Map<String, Object> interruptedResearchReceipt = allReceipts.stream()
				.filter(r -> "verified".equals(r.get("verification"))
						&& Integer.valueOf(2).equals(r.get("purpose")))
				.findFirst()
				.orElseThrow();
		String researchReleaseId = (String) interruptedResearchReceipt.get("releaseId");
		assertThat(interruptedResearchReceipt.get("deliveryStatus")).isEqualTo("delivery-unconfirmed");
		byte[] researchEnc = Base64.getDecoder().decode((String) interruptedResearchReceipt.get("encryptedReceipt"));
		assertThat(Digests.sha256(researchEnc).toHex()).isEqualTo(interruptedResearchReceipt.get("receiptCommitment"));

		assertThat(jdbc.sql("SELECT settlement_state FROM release_receipt WHERE release_id = :id")
				.param("id", Bytes32.fromHex(researchReleaseId).toBytes())
				.query(String.class).single()).isEqualTo("WITHHELD");
		assertThat(chain.client.isReleaseSettled(Bytes32.fromHex(researchReleaseId))).isFalse();

		// Attempting manual settlement reconciliation for the interrupted release is refused (K4), zero payment.
		HttpResponse<String> blockedSettle = postSettlementRetry(researchReleaseId);
		assertThat(blockedSettle.statusCode()).isEqualTo(403);
		assertThat(JsonPath.<String>read(blockedSettle.body(), "$.code")).isEqualTo("DENIED");
		assertThat(researchSettledEvents()).isZero();
		assertThat(creditBalance(AnvilTestChain.PATIENT)).isEqualTo(patientStart);
	}

	// --- helpers -------------------------------------------------------------------------------------

	private Bytes32 createGrant(EvmAddress grantee, Purpose purpose, List<Bytes32> scope) throws Exception {
		String scopeBody = "{\"versionIds\":" + jsonIds(scope) + "}";
		HttpResponse<String> resp = send("POST", "/api/scopes", AnvilTestChain.PATIENT, Role.PATIENT, scopeBody);
		assertThat(resp.statusCode()).as(resp.body()).isEqualTo(200);
		Bytes32 commitment = Bytes32.fromHex(JsonPath.read(resp.body(), "$.scopeCommitment"));
		assertThat(commitment).isEqualTo(ScopeCommitment.compute(AnvilTestChain.PATIENT, scope));
		Bytes32 grantId = AnvilTestChain.randomId();
		long expiresAt = chain.client.now().timestamp() + 86_400L;
		chain.grantAccess(AnvilTestChain.PATIENT_KEY, grantId, grantee, purpose, commitment, expiresAt);
		return grantId;
	}

	private Bytes32 fundResearchOnChain(List<Bytes32> scope, long fee, String studyPurpose, List<String> fields)
			throws Exception {
		Bytes32 requestId = AnvilTestChain.randomId();
		Bytes32 commitment = ScopeCommitment.compute(AnvilTestChain.PATIENT, scope);
		long expiresAt = chain.client.now().timestamp() + 86_400L;
		chain.fundResearchRequest(AnvilTestChain.RESEARCHER_KEY, requestId, AnvilTestChain.PATIENT, commitment, fee,
				expiresAt);
		String fieldsJson = fields.stream().map(f -> "\"" + f + "\"").collect(Collectors.joining(",", "[", "]"));
		HttpResponse<String> resp = send("POST", "/api/research-requests/" + requestId.toHex() + "/terms",
				AnvilTestChain.RESEARCHER, Role.RESEARCHER,
				"{\"studyPurpose\":\"" + studyPurpose + "\",\"fields\":" + fieldsJson + ",\"versionIds\":"
						+ jsonIds(scope) + "}");
		assertThat(resp.statusCode()).as(resp.body()).isEqualTo(200);
		return requestId;
	}

	private HttpResponse<String> postQuery(String template, Bytes32 grantId) throws Exception {
		String body = "{\"grantId\":\"" + grantId.toHex() + "\",\"patient\":\"" + AnvilTestChain.PATIENT.value()
				+ "\",\"windowEnd\":\"" + FIXTURE_END + "\"}";
		return send("POST", "/api/queries/" + template, AnvilTestChain.CLINICIAN, Role.CLINICIAN, body);
	}

	private HttpResponse<String> postResearchExport(Bytes32 requestId, Bytes32 grantId) throws Exception {
		String body = "{\"requestId\":\"" + requestId.toHex() + "\",\"grantId\":\"" + grantId.toHex() + "\"}";
		return send("POST", "/api/research/exports", AnvilTestChain.RESEARCHER, Role.RESEARCHER, body);
	}

	private HttpResponse<String> postSettlementRetry(String releaseId) throws Exception {
		return send("POST", "/api/research/exports/" + releaseId + "/settlement", AnvilTestChain.RESEARCHER,
				Role.RESEARCHER, null);
	}

	private HttpResponse<String> getReceipts() throws Exception {
		HttpResponse<String> resp = send("GET", "/api/receipts", AnvilTestChain.PATIENT, Role.PATIENT, null);
		assertThat(resp.statusCode()).isEqualTo(200);
		return resp;
	}

	private HttpResponse<String> send(String method, String path, EvmAddress wallet, Role role, String json)
			throws Exception {
		HttpRequest.Builder req = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
				.timeout(Duration.ofSeconds(30))
				.header("Authorization", "Bearer " + sessions.create(new VerifiedWallet(wallet, role, 31337)).token());
		if (json != null) {
			req.header("Content-Type", "application/json");
		}
		req.method(method, json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json));
		return http.send(req.build(), HttpResponse.BodyHandlers.ofString());
	}

	record WireObservation(int status, long declaredContentLength, long bytesReceived, boolean ioError) {
		boolean incomplete() {
			return ioError || (declaredContentLength > 0 && bytesReceived < declaredContentLength);
		}
	}

	private WireObservation postRaw(String path, EvmAddress wallet, Role role, String json) throws IOException {
		HttpURLConnection conn = (HttpURLConnection) URI.create("http://127.0.0.1:" + port + path).toURL().openConnection();
		conn.setRequestMethod("POST");
		conn.setConnectTimeout(5_000);
		conn.setReadTimeout(2_000);
		conn.setDoOutput(true);
		conn.setRequestProperty("Authorization", "Bearer " + sessions.create(new VerifiedWallet(wallet, role, 31337)).token());
		conn.setRequestProperty("Content-Type", "application/json");
		conn.setRequestProperty("Connection", "close");
		try (OutputStream out = conn.getOutputStream()) {
			out.write(json.getBytes(StandardCharsets.UTF_8));
		}
		int status = conn.getResponseCode();
		long declared = conn.getContentLengthLong();
		ByteArrayOutputStream received = new ByteArrayOutputStream();
		boolean ioError = false;
		try (InputStream in = status >= 400 ? conn.getErrorStream() : conn.getInputStream()) {
			if (in != null) {
				byte[] buf = new byte[64];
				int n;
				while ((n = in.read(buf)) != -1) {
					received.write(buf, 0, n);
				}
			}
		}
		catch (IOException ex) {
			ioError = true;
		}
		finally {
			conn.disconnect();
		}
		return new WireObservation(status, declared, received.size(), ioError);
	}

	private long receiptRows() {
		return jdbc.sql("SELECT COUNT(*) FROM release_receipt").query(Long.class).single();
	}

	private int releaseRecordedEvents() {
		return countEvents(CONSENT, RELEASE_RECORDED_TOPIC);
	}

	private int researchSettledEvents() {
		return countEvents(SETTLEMENT, RESEARCH_SETTLED_TOPIC);
	}

	private int countEvents(String address, String topic0) {
		JsonNode logs = chain.raw("eth_getLogs", Map.of(
				"fromBlock", "0x" + Long.toHexString(chain.startBlock + 1),
				"toBlock", "latest",
				"address", address,
				"topics", List.of(topic0)));
		return logs.size();
	}

	private BigInteger creditBalance(EvmAddress account) {
		String data = FunctionEncoder.encode(new Function("creditBalances",
				List.of(new Address(account.value())), List.of()));
		String hex = chain.raw("eth_call", Map.of("to", SETTLEMENT, "data", data), "latest").asString();
		return Numeric.toBigInt(hex);
	}

	private static String jsonIds(List<Bytes32> ids) {
		return ids.stream().map(id -> "\"" + id.toHex() + "\"").collect(Collectors.joining(",", "[", "]"));
	}
}
