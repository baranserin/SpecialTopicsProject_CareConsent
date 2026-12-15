package com.careconsent.gateway.records;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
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

import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;
import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.auth.SessionStore;
import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.VersionAnchors;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.storage.FakeKuboNode;
import com.jayway.jsonpath.JsonPath;

/**
 * The record endpoints over the real import, crypto and manifest code, two fake Kubo nodes and a chain
 * whose registrations the test controls (the patient's wallet "signs" {@code registerVersion}).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(RecordsEndpointTest.ControlledChain.class)
class RecordsEndpointTest {

	static final EvmAddress PATIENT = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");

	static final EvmAddress OTHER_PATIENT = EvmAddress.of("0x976EA74026E726554dB657fA54763abd0C3a0aa9");

	static final Path ROOT = Path.of("..").toAbsolutePath().normalize();

	static final FakeKuboNode NODE_A = start();

	static final FakeKuboNode NODE_B = start();

	/** Registrations the patient's wallet has made, by versionId. */
	static final Map<Bytes32, AnchoredVersion> REGISTERED = new ConcurrentHashMap<>();

	@TestConfiguration
	static class ControlledChain {

		@Bean
		@Primary
		VersionAnchors controlledAnchors() {
			return versionId -> Optional.ofNullable(REGISTERED.get(versionId));
		}
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	SessionStore sessions;

	@Autowired
	JdbcClient jdbc;

	static FakeKuboNode start() {
		try {
			return new FakeKuboNode();
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	@DynamicPropertySource
	static void isolate(DynamicPropertyRegistry registry) throws IOException {
		Path kekDir = Files.createTempDirectory("cc-records");
		registry.add("spring.datasource.url", () -> "jdbc:h2:mem:records-endpoint;DB_CLOSE_DELAY=-1");
		registry.add("careconsent.keys.kek-path", () -> kekDir.resolve("test.kek").toString());
		registry.add("careconsent.keys.generate-if-missing", () -> "true");
		registry.add("careconsent.ipfs.node-a-api-url", NODE_A::apiUrl);
		registry.add("careconsent.ipfs.node-b-api-url", NODE_B::apiUrl);
	}

	@AfterAll
	static void stop() {
		NODE_A.close();
		NODE_B.close();
	}

	@BeforeEach
	void cleanState() {
		REGISTERED.clear();
		jdbc.sql("DELETE FROM patient_binding").update();
		jdbc.sql("UPDATE storage_manifest SET replaces_version_id = NULL").update();
		jdbc.sql("DELETE FROM storage_manifest").update();
	}

	String token(Role role) {
		return token(PATIENT, role);
	}

	String token(EvmAddress wallet, Role role) {
		return "Bearer " + sessions.create(new VerifiedWallet(wallet, role, 31337)).token();
	}

	static String fixture(String relative) {
		try {
			return Files.readString(ROOT.resolve(relative));
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	ResultActions importBundle(String bundleJson) throws Exception {
		return mvc.perform(post("/api/records/import").header("Authorization", token(Role.PATIENT))
				.contentType(MediaType.APPLICATION_JSON).content(bundleJson));
	}

	/** Plays the wallet: registers every returned version exactly as the import answered. */
	static void registerAll(String importResponse) {
		List<Map<String, String>> versions = JsonPath.read(importResponse, "$");
		for (Map<String, String> v : versions) {
			Bytes32 id = Bytes32.fromHex(v.get("versionId"));
			REGISTERED.put(id, new AnchoredVersion(id, PATIENT, Bytes32.fromHex(v.get("ciphertextDigest")),
					Bytes32.fromHex(v.get("replacesVersionId")), 1_764_000_000L, false));
		}
	}

	@Test
	void importReturnsTheRegistrationPayloadForEveryResource() throws Exception {
		String body = importBundle(fixture("semantic/fixtures/valid/p01.fhir.json"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].versionId").value(org.hamcrest.Matchers.matchesPattern("0x[0-9a-f]{64}")))
				.andExpect(jsonPath("$[0].ciphertextDigest").value(org.hamcrest.Matchers.matchesPattern("0x[0-9a-f]{64}")))
				.andExpect(jsonPath("$[0].replacesVersionId").value("0x" + "0".repeat(64)))
				.andReturn().getResponse().getContentAsString();

		List<String> sources = JsonPath.read(body, "$[*].sourceResource");
		assertThat(sources).contains("MedicationStatement/ms02", "Observation/sym2");
		assertNoCid(body);
	}

	@Test
	void unregisteredVersionsAreListedAsPendingWithoutClinicalFields() throws Exception {
		importBundle(fixture("semantic/fixtures/valid/p01.fhir.json")).andExpect(status().isOk());

		String list = mvc.perform(get("/api/records").header("Authorization", token(Role.PATIENT)))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();

		List<String> registration = JsonPath.read(list, "$[*].versions[*].registration");
		assertThat(registration).isNotEmpty().containsOnly("pending");
		List<String> summaries = JsonPath.read(list, "$[*].versions[*].summary");
		assertThat(summaries).containsOnly("");
		assertThat(list).doesNotContain("Ciprofloxacin");
	}

	@Test
	void registeredVersionsAreVerifiedDecryptedAndShapedLikeTheFrontendModel() throws Exception {
		registerAll(importBundle(fixture("semantic/fixtures/valid/p01.fhir.json"))
				.andReturn().getResponse().getContentAsString());

		String list = mvc.perform(get("/api/records").header("Authorization", token(Role.PATIENT)))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();

		List<Map<String, Object>> cipro = JsonPath.read(list, "$[?(@.title == 'Ciprofloxacin')]");
		assertThat(cipro).hasSize(1);
		Map<String, Object> record = cipro.get(0);
		assertThat(record).containsKeys("recordKey", "resourceType", "title", "versions");
		@SuppressWarnings("unchecked")
		Map<String, Object> version = ((List<Map<String, Object>>) record.get("versions")).get(0);
		assertThat(version).containsKeys("versionId", "owner", "ciphertextDigest", "replacesVersionId", "registeredAt",
				"retired", "resourceType", "recordedAt", "status", "summary", "source");
		assertThat(version.get("registration")).isEqualTo("registered");
		assertThat(version.get("status")).isEqualTo("completed");
		assertThat((String) version.get("summary")).contains("Ciprofloxacin", "2025-11-24T00:00:00Z", "2025-12-01T00:00:00Z");
		assertThat(version.get("owner")).isEqualTo(PATIENT.value());
		assertNoCid(list);
	}

	@Test
	void registrationStatusComparesTheChainWithTheManifest() throws Exception {
		String imported = importBundle(fixture("semantic/fixtures/valid/p01.fhir.json")).andReturn().getResponse()
				.getContentAsString();
		String versionId = JsonPath.read(imported, "$[0].versionId");

		mvc.perform(get("/api/records/versions/" + versionId + "/registration").header("Authorization", token(Role.PATIENT)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.registered").value(false))
				.andExpect(jsonPath("$.digestMatches").value(false));
		registerAll(imported);
		mvc.perform(get("/api/records/versions/" + versionId + "/registration").header("Authorization", token(Role.PATIENT)))
				.andExpect(jsonPath("$.registered").value(true))
				.andExpect(jsonPath("$.ownerMatches").value(true))
				.andExpect(jsonPath("$.digestMatches").value(true));
		mvc.perform(get("/api/records/versions/0x" + "ab".repeat(32) + "/registration").header("Authorization", token(Role.PATIENT)))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"));
	}

	/** TC-IMP-002 over HTTP: the rule and field come back, nothing is stored. */
	@Test
	void aMalformedBundleIsRejectedWithItsRule() throws Exception {
		importBundle(fixture("semantic/fixtures/invalid/N08.json"))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
				.andExpect(jsonPath("$.errors[0].rule").value("R10"))
				.andExpect(jsonPath("$.errors[0].field").value("Observation.valueQuantity.value"));
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isZero();
	}

	/** TC-IMP-003 over HTTP: P02 data in the P01 session is denied. */
	@Test
	void anotherPatientsBundleIsDenied() throws Exception {
		importBundle(fixture("semantic/fixtures/valid/p01.fhir.json")).andExpect(status().isOk());
		long stored = jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single();

		importBundle(fixture("semantic/fixtures/valid/p02.fhir.json"))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"));
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isEqualTo(stored);
	}

	@Test
	void aCorrectionJoinsTheSameRecord() throws Exception {
		String imported = importBundle(fixture("semantic/fixtures/valid/p01.fhir.json")).andReturn().getResponse()
				.getContentAsString();
		registerAll(imported);
		String c04 = JsonPath.<List<String>>read(imported, "$[?(@.sourceResource == 'Condition/c04')].versionId").get(0);
		String correction = singleResourceBundle("Condition/c04");

		String corrected = mvc.perform(post("/api/records/versions/" + c04 + "/corrections")
				.header("Authorization", token(Role.PATIENT)).contentType(MediaType.APPLICATION_JSON).content(correction))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.replacesVersionId").value(c04))
				.andReturn().getResponse().getContentAsString();
		registerAll("[" + corrected + "]");

		String list = mvc.perform(get("/api/records").header("Authorization", token(Role.PATIENT)))
				.andReturn().getResponse().getContentAsString();
		List<List<Object>> versions = JsonPath.read(list, "$[?(@.recordKey == '" + c04 + "')].versions");
		assertThat(versions.get(0)).hasSize(2);
	}

	@Test
	void onlyPatientsMayUseRecordEndpoints() throws Exception {
		mvc.perform(post("/api/records/import").header("Authorization", token(Role.CLINICIAN))
				.contentType(MediaType.APPLICATION_JSON).content(fixture("semantic/fixtures/valid/p01.fhir.json")))
				.andExpect(status().isForbidden());
		mvc.perform(get("/api/records").header("Authorization", token(Role.RESEARCHER))).andExpect(status().isForbidden());
		mvc.perform(get("/api/records")).andExpect(status().isUnauthorized());
	}

	@Test
	void anotherPatientCannotListInspectOrCorrectThisPatientsVersions() throws Exception {
		String imported = importBundle(fixture("semantic/fixtures/valid/p01.fhir.json")).andReturn().getResponse()
				.getContentAsString();
		registerAll(imported);
		String c04 = JsonPath.<List<String>>read(imported, "$[?(@.sourceResource == 'Condition/c04')].versionId").get(0);
		long storedBefore = jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single();

		String otherList = mvc.perform(get("/api/records").header("Authorization", token(OTHER_PATIENT, Role.PATIENT)))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		assertThat(otherList).isEqualTo("[]");
		assertThat(otherList).doesNotContain(c04, "Ciprofloxacin");
		assertNoCid(otherList);

		String otherRegBody = mvc.perform(get("/api/records/versions/" + c04 + "/registration")
				.header("Authorization", token(OTHER_PATIENT, Role.PATIENT)))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"))
				.andReturn().getResponse().getContentAsString();
		String unknownRegBody = mvc.perform(get("/api/records/versions/0x" + "ef".repeat(32) + "/registration")
				.header("Authorization", token(OTHER_PATIENT, Role.PATIENT)))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"))
				.andReturn().getResponse().getContentAsString();
		assertThat(otherRegBody).as("another patient's version and an unknown version get the same denial")
				.isEqualTo(unknownRegBody);
		assertNoCid(otherRegBody);

		String otherCorrection = singleResourceBundle("semantic/fixtures/valid/p02.fhir.json", "Condition/c01");
		mvc.perform(post("/api/records/versions/" + c04 + "/corrections")
				.header("Authorization", token(OTHER_PATIENT, Role.PATIENT))
				.contentType(MediaType.APPLICATION_JSON).content(otherCorrection))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isEqualTo(storedBefore);

		mvc.perform(get("/api/records/versions/" + c04 + "/registration").header("Authorization", token(Role.CLINICIAN)))
				.andExpect(status().isForbidden());
		mvc.perform(get("/api/records/versions/" + c04 + "/registration").header("Authorization", token(Role.RESEARCHER)))
				.andExpect(status().isForbidden());
	}

	@Test
	void mismatchedOnChainOwnerOrDigestWithholdsClinicalFields() throws Exception {
		String imported = importBundle(fixture("semantic/fixtures/valid/p01.fhir.json")).andReturn().getResponse()
				.getContentAsString();
		String c04 = JsonPath.<List<String>>read(imported, "$[?(@.sourceResource == 'Condition/c04')].versionId").get(0);
		String wrongDigest = "0x" + "11".repeat(32);
		REGISTERED.put(Bytes32.fromHex(c04), new AnchoredVersion(Bytes32.fromHex(c04), PATIENT,
				Bytes32.fromHex(wrongDigest), Bytes32.ZERO, 1_764_000_000L, false));

		mvc.perform(get("/api/records/versions/" + c04 + "/registration").header("Authorization", token(Role.PATIENT)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.registered").value(true))
				.andExpect(jsonPath("$.ownerMatches").value(true))
				.andExpect(jsonPath("$.digestMatches").value(false));

		String list = mvc.perform(get("/api/records").header("Authorization", token(Role.PATIENT)))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		List<String> regState = JsonPath.read(list, "$[*].versions[?(@.versionId == '" + c04 + "')].registration");
		List<String> summary = JsonPath.read(list, "$[*].versions[?(@.versionId == '" + c04 + "')].summary");
		assertThat(regState).containsExactly("mismatch");
		assertThat(summary).containsExactly("");
		assertNoCid(list);
	}

	@Test
	void malformedVersionIdsAreValidationFailures() throws Exception {
		mvc.perform(get("/api/records/versions/0x1234/registration").header("Authorization", token(Role.PATIENT)))
				.andExpect(status().isUnprocessableContent());
	}

	private static String singleResourceBundle(String sourceResource) {
		return singleResourceBundle("semantic/fixtures/valid/p01.fhir.json", sourceResource);
	}

	private static String singleResourceBundle(String fixturePath, String sourceResource) {
		String full = fixture(fixturePath);
		List<Object> entries = JsonPath.read(full, "$.entry");
		Object patient = entries.get(0);
		Object match = entries.stream().filter(e -> {
			Map<String, Object> r = JsonPath.read(e, "$.resource");
			return (r.get("resourceType") + "/" + r.get("id")).equals(sourceResource);
		}).findFirst().orElseThrow();
		return "{\"resourceType\":\"Bundle\",\"type\":\"collection\",\"entry\":["
				+ net.minidev.json.JSONValue.toJSONString(patient) + "," + net.minidev.json.JSONValue.toJSONString(match) + "]}";
	}

	private static void assertNoCid(String body) {
		assertThat(body).doesNotContainPattern("\\bQm[1-9A-HJ-NP-Za-km-z]{44}\\b").doesNotContainPattern("\\bbaf[a-z2-7]{50,}\\b");
	}
}
