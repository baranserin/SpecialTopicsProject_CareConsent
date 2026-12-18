package com.careconsent.gateway.release;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.math.BigInteger;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.UnaryOperator;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.careconsent.gateway.access.FakeConsentChain;
import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;
import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.auth.SessionStore;
import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ConsentChain;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.ReleaseAnchors;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.chain.ResearchRequest;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.chain.VersionAnchors;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.semantic.HealthRecordImporter;
import com.careconsent.gateway.semantic.HealthRecordImporter.ImportedVersion;
import com.careconsent.gateway.semantic.QueryService;
import com.careconsent.gateway.storage.FakeKuboNode;
import com.careconsent.gateway.storage.KuboFaults;
import com.jayway.jsonpath.JsonPath;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The release path over HTTP with the real security, import, storage, consent, query and receipt code, two
 * fake Kubo nodes, a chain the test controls and a contract-rule fake for the gateway's own transactions.
 * Patients import the semantic module's {@code p01}–{@code p03} bundles through the real importer, so every
 * version carries the payload a real import stores.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(ReleaseTestSupport.Controlled.class)
abstract class ReleaseTestSupport {

	static final EvmAddress PATIENT = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"); // Anvil #2, P01

	static final EvmAddress CLINICIAN = EvmAddress.of("0x90F79bf6EB2c4f870365E785982E1f101E93b906"); // Anvil #3

	static final EvmAddress RESEARCHER = EvmAddress.of("0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"); // Anvil #4

	static final EvmAddress PATIENT_P03 = EvmAddress.of("0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"); // Anvil #5

	static final EvmAddress PATIENT_P02 = EvmAddress.of("0x976EA74026E726554dB657fA54763abd0C3a0aa9"); // Anvil #6

	static final EvmAddress OTHER_CLINICIAN = EvmAddress.of("0x14dC79964da2C08b23698B3D3cc7Ca32193d9955"); // Anvil #7

	static final Path REPO = Path.of("..").toAbsolutePath().normalize();

	static final JsonMapper JSON = JsonMapper.builder().build();

	static final FakeKuboNode NODE_A = start();

	static final FakeKuboNode NODE_B = start();

	static final Map<Bytes32, AnchoredVersion> REGISTERED = new ConcurrentHashMap<>();

	static final FakeConsentChain CHAIN = new FakeConsentChain(id -> Optional.ofNullable(REGISTERED.get(id)));

	static final FakeReleaseAnchors ANCHORS = new FakeReleaseAnchors(CHAIN);

	static final ControlledTransmitter TRANSMITTER = new ControlledTransmitter();

	/** Chain time of every test: 2026-12-07T12:00:00Z, so the current window ends on 2026-12-07. */
	static final long NOW = 1_796_644_800L;

	@TestConfiguration
	static class Controlled {

		@Bean
		@Primary
		VersionAnchors controlledAnchors() {
			return id -> Optional.ofNullable(REGISTERED.get(id));
		}

		@Bean
		@Primary
		ConsentChain controlledConsentChain() {
			return CHAIN;
		}

		@Bean
		@Primary
		ReleaseAnchors controlledReleaseAnchors() {
			return ANCHORS;
		}

		@Bean
		@Primary
		ResponseTransmitter controlledTransmitter() {
			return TRANSMITTER;
		}
	}

	/**
	 * Records, at the first body byte, which releases were already anchored (TC-AUD-001), and can break the
	 * transport after the first bytes (TC-ERR-003, TC-AUD-002 H07).
	 */
	static final class ControlledTransmitter extends ResponseTransmitter {

		volatile boolean breakAfterFirstBytes;

		final List<List<String>> anchoredAtFirstByte = new ArrayList<>();

		@Override
		protected void write(OutputStream out, byte[] bytes) throws IOException {
			anchoredAtFirstByte.add(ANCHORS.releases.keySet().stream().map(Bytes32::toHex).toList());
			if (breakAfterFirstBytes) {
				out.write(bytes, 0, Math.min(16, bytes.length));
				throw new IOException("connection reset by the test after the first bytes");
			}
			out.write(bytes);
		}
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	SessionStore sessions;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	HealthRecordImporter importer;

	@Autowired
	QueryService queries;

	@Autowired
	ReleasePipeline pipeline;

	/** {@code P01/ms04} → versionId, for every imported version. */
	final Map<String, Bytes32> versions = new HashMap<>();

	final Map<Bytes32, String> labels = new HashMap<>();

	/**
	 * The nodes are shared by every subclass (one cached Spring context), so they stop with the JVM rather
	 * than after the first test class.
	 */
	static FakeKuboNode start() {
		try {
			FakeKuboNode node = new FakeKuboNode();
			Runtime.getRuntime().addShutdownHook(new Thread(node::close));
			return node;
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	@DynamicPropertySource
	static void isolate(DynamicPropertyRegistry registry) throws IOException {
		Path kekDir = Files.createTempDirectory("cc-release");
		registry.add("spring.datasource.url", () -> "jdbc:h2:mem:release-endpoints;DB_CLOSE_DELAY=-1");
		registry.add("careconsent.keys.kek-path", () -> kekDir.resolve("test.kek").toString());
		registry.add("careconsent.keys.generate-if-missing", () -> "true");
		registry.add("careconsent.ipfs.node-a-api-url", NODE_A::apiUrl);
		registry.add("careconsent.ipfs.node-b-api-url", NODE_B::apiUrl);
		registry.add("careconsent.auth.roles[" + PATIENT.value() + "]", () -> "patient");
		registry.add("careconsent.auth.roles[" + PATIENT_P02.value() + "]", () -> "patient");
		registry.add("careconsent.auth.roles[" + PATIENT_P03.value() + "]", () -> "patient");
		registry.add("careconsent.auth.roles[" + CLINICIAN.value() + "]", () -> "clinician");
		registry.add("careconsent.auth.roles[" + OTHER_CLINICIAN.value() + "]", () -> "clinician");
		registry.add("careconsent.auth.roles[" + RESEARCHER.value() + "]", () -> "researcher");
	}

	@BeforeEach
	void cleanState() {
		KuboFaults.heal(NODE_A, NODE_B);
		REGISTERED.clear();
		CHAIN.grants.clear();
		CHAIN.requests.clear();
		CHAIN.down = false;
		CHAIN.contractRefuses = false;
		CHAIN.time.set(NOW);
		ANCHORS.reset();
		TRANSMITTER.breakAfterFirstBytes = false;
		TRANSMITTER.anchoredAtFirstByte.clear();
		pipeline.setBeforeRecheck(null);
		pipeline.setStageListener(null);
		for (String table : List.of("release_receipt", "access_request", "research_terms", "scope_manifest",
				"patient_binding")) {
			jdbc.sql("DELETE FROM " + table).update();
		}
		jdbc.sql("UPDATE storage_manifest SET replaces_version_id = NULL").update();
		jdbc.sql("DELETE FROM storage_manifest").update();
		importAndRegister(PATIENT, "P01", UnaryOperator.identity());
	}

	@AfterEach
	void heal() {
		KuboFaults.heal(NODE_A, NODE_B);
		pipeline.setBeforeRecheck(null);
		pipeline.setStageListener(null);
	}

	// --- fixtures ---------------------------------------------------------------------------------

	static JsonNode bundle(String patient) {
		try {
			return JSON.readTree(Files.readString(REPO.resolve("semantic/fixtures/valid/" + patient.toLowerCase() + ".fhir.json")));
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	/** Imports a patient's bundle (optionally altered) as {@code owner} and registers every version on chain. */
	void importAndRegister(EvmAddress owner, String patient, UnaryOperator<JsonNode> alter) {
		for (ImportedVersion v : importer.importBundle(owner, alter.apply(bundle(patient)))) {
			String label = patient + "/" + v.sourceResource().substring(v.sourceResource().indexOf('/') + 1);
			versions.put(label, v.versionId());
			labels.put(v.versionId(), label);
			REGISTERED.put(v.versionId(), new AnchoredVersion(v.versionId(), owner, v.ciphertextDigest(), Bytes32.ZERO,
					1_764_000_000L, false));
		}
	}

	List<Bytes32> all(String patient) {
		return versions.entrySet().stream().filter(e -> e.getKey().startsWith(patient + "/")).map(Map.Entry::getValue)
				.toList();
	}

	List<Bytes32> ids(String... labelList) {
		return List.of(labelList).stream().map(versions::get).toList();
	}

	// --- HTTP ---------------------------------------------------------------------------------------

	String token(EvmAddress wallet, Role role) {
		return "Bearer " + sessions.create(new VerifiedWallet(wallet, role, 31337)).token();
	}

	ResultActions call(MockHttpServletRequestBuilder request, EvmAddress wallet, Role role, String json) throws Exception {
		if (wallet != null) {
			request = request.header("Authorization", token(wallet, role));
		}
		if (json != null) {
			request = request.contentType(MediaType.APPLICATION_JSON).content(json);
		}
		return mvc.perform(request);
	}

	static String json(List<Bytes32> list) {
		return list.stream().map(id -> "\"" + id.toHex() + "\"").collect(Collectors.joining(",", "[", "]"));
	}

	/** Plays the patient's wallet: registers the scope at the gateway, then signs grantAccess. */
	Bytes32 grant(EvmAddress patient, EvmAddress grantee, Purpose purpose, long expiresAt, List<Bytes32> scope)
			throws Exception {
		String body = call(post("/api/scopes"), patient, Role.PATIENT, "{\"versionIds\":" + json(scope) + "}")
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		Bytes32 commitment = Bytes32.fromHex(JsonPath.read(body, "$.scopeCommitment"));
		assertThat(commitment).isEqualTo(ScopeCommitment.compute(patient, scope));
		Bytes32 grantId = OpaqueIds.newRequestId();
		CHAIN.grant(grantId, patient, grantee, purpose, commitment, expiresAt);
		return grantId;
	}

	/** Plays the researcher's wallet: funds a request on chain, then fixes its terms at the gateway. */
	Bytes32 fundResearch(List<Bytes32> scope, List<String> fields, long expiresAt) throws Exception {
		return fundResearch(scope, STUDY, fields, expiresAt);
	}

	Bytes32 fundResearch(List<Bytes32> scope, String studyPurpose, List<String> fields, long expiresAt) throws Exception {
		Bytes32 requestId = OpaqueIds.newRequestId();
		CHAIN.requests.put(requestId, new ResearchRequest(requestId, RESEARCHER, PATIENT,
				ScopeCommitment.compute(PATIENT, scope), BigInteger.TEN, NOW - 60, expiresAt, RequestStatus.FUNDED,
				Bytes32.ZERO, 0));
		String fieldJson = fields.stream().map(f -> "\"" + f + "\"").collect(Collectors.joining(",", "[", "]"));
		call(post("/api/research-requests/" + requestId.toHex() + "/terms"), RESEARCHER, Role.RESEARCHER,
				"{\"studyPurpose\":\"" + studyPurpose + "\",\"fields\":" + fieldJson + ",\"versionIds\":" + json(scope) + "}")
				.andExpect(status().isOk());
		return requestId;
	}

	static final String STUDY = "Synthetic antibiotic exposure study";

	ResultActions query(String template, EvmAddress clinician, Bytes32 grantId, EvmAddress patient, String windowEnd)
			throws Exception {
		String body = "{\"grantId\":\"" + grantId.toHex() + "\",\"patient\":\"" + patient.value() + "\""
				+ (windowEnd == null ? "" : ",\"windowEnd\":\"" + windowEnd + "\"") + "}";
		return call(post("/api/queries/" + template), clinician, Role.CLINICIAN, body);
	}

	long receiptRows() {
		return jdbc.sql("SELECT COUNT(*) FROM release_receipt").query(Long.class).single();
	}

	String anchorState(String releaseId) {
		return jdbc.sql("SELECT anchor_state FROM release_receipt WHERE release_id = :id")
				.param("id", Bytes32.fromHex(releaseId).toBytes()).query(String.class).single();
	}

	List<String> rowLabels(String body) {
		List<String> rowVersions = JsonPath.read(body, "$.rows[*].version");
		return rowVersions.stream().map(v -> labels.get(Bytes32.fromHex(v))).toList();
	}
}
