package com.careconsent.gateway.records;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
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
import com.careconsent.gateway.storage.StoragePipeline;
import com.careconsent.gateway.storage.StorageUnavailableException;
import com.jayway.jsonpath.JsonPath;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * IR-04 (S1 / FR-03, FR-05..FR-08, FR-27): verifies that a bundle import interrupted part-way through
 * reports truthful partial progress ({@code 503 UNAVAILABLE}), keeps stored versions visible as
 * {@code pending}, and resumes cleanly on retry without creating duplicate versions, while still
 * allowing an intentional repeat import once prior versions are registered on chain (TC-STO-001).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(ImportRecoveryTest.ControlledChain.class)
@ExtendWith(OutputCaptureExtension.class)
class ImportRecoveryTest {

	static final EvmAddress PATIENT = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");

	static final EvmAddress OTHER_PATIENT = EvmAddress.of("0x976EA74026E726554dB657fA54763abd0C3a0aa9");

	static final Path ROOT = Path.of("..").toAbsolutePath().normalize();

	static final JsonMapper JSON = JsonMapper.builder().build();

	static final FakeKuboNode NODE_A = start();

	static final FakeKuboNode NODE_B = start();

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

	@MockitoSpyBean
	StoragePipeline storage;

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
		Path kekDir = Files.createTempDirectory("cc-import-recovery");
		registry.add("spring.datasource.url", () -> "jdbc:h2:mem:import-recovery;DB_CLOSE_DELAY=-1");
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
		reset(storage);
		REGISTERED.clear();
		jdbc.sql("DELETE FROM import_batch").update();
		jdbc.sql("DELETE FROM patient_binding").update();
		jdbc.sql("UPDATE storage_manifest SET replaces_version_id = NULL").update();
		jdbc.sql("DELETE FROM storage_manifest").update();
	}

	@AfterEach
	void resetSpies() {
		reset(storage);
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

	ResultActions importBundle(EvmAddress wallet, String bundleJson) throws Exception {
		return mvc.perform(post("/api/records/import")
				.header("Authorization", token(wallet, Role.PATIENT))
				.contentType(MediaType.APPLICATION_JSON)
				.content(bundleJson));
	}

	static void registerAll(EvmAddress owner, String importResponse) {
		List<Map<String, String>> versions = JsonPath.read(importResponse, "$");
		for (Map<String, String> v : versions) {
			Bytes32 id = Bytes32.fromHex(v.get("versionId"));
			REGISTERED.put(id, new AnchoredVersion(id, owner, Bytes32.fromHex(v.get("ciphertextDigest")),
					Bytes32.fromHex(v.get("replacesVersionId")), 1_764_000_000L, false));
		}
	}

	private void failOnStoreAttempt(int failAtCall) {
		AtomicInteger calls = new AtomicInteger();
		doAnswer(inv -> {
			if (calls.incrementAndGet() == failAtCall) {
				throw new StorageUnavailableException("simulated IPFS outage on resource #" + failAtCall);
			}
			return inv.callRealMethod();
		}).when(storage).store(any(), any(), any(), any(), any());
	}

	@Test
	@DisplayName("IR-04: interruption on 3rd resource returns 503 with progress; retry completes with zero duplicates")
	void interruptedImportReportsPartialProgressAndRetryCompletesWithoutDuplicates() throws Exception {
		String p01 = fixture("semantic/fixtures/valid/p01.fhir.json");
		failOnStoreAttempt(3);

		String interrupted = importBundle(PATIENT, p01)
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.code").value("UNAVAILABLE"))
				.andExpect(jsonPath("$.storedCount").value(2))
				.andExpect(jsonPath("$.totalCount").value(25))
				.andExpect(jsonPath("$.storedVersionIds.length()").value(2))
				.andReturn().getResponse().getContentAsString();
		assertThat(interrupted).contains("2 of 25").contains("retrying the same bundle is safe");
		assertNoCid(interrupted);

		List<String> partialIds = JsonPath.read(interrupted, "$.storedVersionIds");
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isEqualTo(2L);

		// Already-stored versions are visible as pending without clinical fields
		String pending = mvc.perform(get("/api/records").header("Authorization", token(PATIENT, Role.PATIENT)))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		List<String> pendingIds = JsonPath.read(pending, "$[*].versions[*].versionId");
		List<String> pendingStates = JsonPath.read(pending, "$[*].versions[*].registration");
		assertThat(pendingIds).containsExactlyInAnyOrderElementsOf(partialIds);
		assertThat(pendingStates).containsOnly("pending");

		// Restore storage and retry the same bundle (even with different whitespace)
		reset(storage);
		String compactP01 = JSON.writeValueAsString(JSON.readTree(p01));
		String completed = importBundle(PATIENT, compactP01)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(25))
				.andReturn().getResponse().getContentAsString();

		List<String> completedIds = JsonPath.read(completed, "$[*].versionId");
		assertThat(completedIds.subList(0, 2)).as("first two versions reused, not duplicated").isEqualTo(partialIds);
		assertThat(completedIds).doesNotHaveDuplicates();
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isEqualTo(25L);

		// All 25 versions register and read back cleanly
		registerAll(PATIENT, completed);
		String registered = mvc.perform(get("/api/records").header("Authorization", token(PATIENT, Role.PATIENT)))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		assertThat(JsonPath.<List<String>>read(registered, "$[*].versions[*].registration"))
				.hasSize(25).containsOnly("registered");
	}

	@Test
	@DisplayName("IR-04: multiple consecutive interruptions accumulate progress and finish with zero duplicates")
	void repeatedInterruptionsAccumulateProgressWithoutDuplicates() throws Exception {
		String p01 = fixture("semantic/fixtures/valid/p01.fhir.json");

		// 1st attempt: stores 2, fails on 3rd
		failOnStoreAttempt(3);
		String first = importBundle(PATIENT, p01)
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.storedCount").value(2))
				.andExpect(jsonPath("$.totalCount").value(25))
				.andReturn().getResponse().getContentAsString();
		List<String> firstIds = JsonPath.read(first, "$.storedVersionIds");

		// 2nd attempt: reuses 2, stores 3 more, fails on the 4th new store (index 5)
		reset(storage);
		failOnStoreAttempt(4);
		String second = importBundle(PATIENT, p01)
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.storedCount").value(5))
				.andExpect(jsonPath("$.totalCount").value(25))
				.andReturn().getResponse().getContentAsString();
		List<String> secondIds = JsonPath.read(second, "$.storedVersionIds");
		assertThat(secondIds.subList(0, 2)).isEqualTo(firstIds);
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isEqualTo(5L);

		// 3rd attempt: completes remaining 20 resources
		reset(storage);
		String completed = importBundle(PATIENT, p01)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(25))
				.andReturn().getResponse().getContentAsString();
		List<String> finalIds = JsonPath.read(completed, "$[*].versionId");
		assertThat(finalIds.subList(0, 5)).isEqualTo(secondIds);
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isEqualTo(25L);
	}

	@Test
	@DisplayName("IR-04: retrying a completed but still-pending import returns the exact same versions with zero new stores")
	void retryingCompletedUnregisteredImportReturnsSameVersionsWithoutDuplicates() throws Exception {
		String p01 = fixture("semantic/fixtures/valid/p01.fhir.json");

		String first = importBundle(PATIENT, p01)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(25))
				.andReturn().getResponse().getContentAsString();

		clearInvocations(storage);
		String second = importBundle(PATIENT, p01)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(25))
				.andReturn().getResponse().getContentAsString();

		assertThat(second).isEqualTo(first);
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isEqualTo(25L);
		verify(storage, never()).store(any(), any(), any(), any(), any());
	}

	@Test
	@DisplayName("TC-STO-001 compatibility: intentional re-import after on-chain registration creates fresh versions")
	void intentionalReimportAfterOnChainRegistrationStartsFreshBatch() throws Exception {
		String p02 = fixture("semantic/fixtures/valid/p02.fhir.json");

		String first = importBundle(OTHER_PATIENT, p02)
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		registerAll(OTHER_PATIENT, first);
		List<String> firstIds = JsonPath.read(first, "$[*].versionId");

		String second = importBundle(OTHER_PATIENT, p02)
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		List<String> secondIds = JsonPath.read(second, "$[*].versionId");

		assertThat(secondIds).hasSameSizeAs(firstIds);
		assertThat(secondIds).doesNotContainAnyElementsOf(firstIds);
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single())
				.isEqualTo(firstIds.size() * 2L);
	}

	@Test
	@DisplayName("IR-04 ownership: distinct wallets get separate import keys and foreign bundles are denied before storage")
	void differentPatientsGetSeparateImportKeysAndCannotCrossImport() throws Exception {
		String p01 = fixture("semantic/fixtures/valid/p01.fhir.json");
		String p02 = fixture("semantic/fixtures/valid/p02.fhir.json");

		importBundle(PATIENT, p01).andExpect(status().isOk());
		importBundle(OTHER_PATIENT, p02).andExpect(status().isOk());

		List<byte[]> keys = jdbc.sql("SELECT DISTINCT import_key FROM import_batch").query(byte[].class).list();
		assertThat(keys).hasSize(2);

		long before = jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single();
		importBundle(OTHER_PATIENT, p01)
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"));
		assertThat(jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single()).isEqualTo(before);
	}

	@Test
	@DisplayName("IR-04 privacy: interrupted import and retry leak no clinical marker, CID, or full importKey/versionId to logs or DB")
	void interruptedImportAndRetryLeakNoMarkersOrSecrets(CapturedOutput output) throws Exception {
		String marker = "SYNTHETIC-IR04-CLINICAL-MARKER-5193";
		JsonNode tree = JSON.readTree(fixture("semantic/fixtures/valid/p01.fhir.json"));
		for (JsonNode entry : tree.get("entry")) {
			ObjectNode res = (ObjectNode) entry.get("resource");
			if ("ms04".equals(res.get("id").asString())) {
				res.putArray("note").addObject().put("text", marker);
			}
		}
		String markedBundle = JSON.writeValueAsString(tree);

		failOnStoreAttempt(3);
		String interrupted = importBundle(PATIENT, markedBundle)
				.andExpect(status().isServiceUnavailable())
				.andReturn().getResponse().getContentAsString();
		reset(storage);
		String completed = importBundle(PATIENT, markedBundle)
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();

		assertThat(interrupted).doesNotContain(marker);
		assertThat(completed).doesNotContain(marker);
		assertNoCid(interrupted);
		assertNoCid(completed);

		HexFormat hex = HexFormat.of();
		List<byte[]> importKeys = jdbc.sql("SELECT DISTINCT import_key FROM import_batch").query(byte[].class).list();
		List<byte[]> versionIds = jdbc.sql("SELECT version_id FROM import_batch").query(byte[].class).list();
		assertThat(importKeys).hasSize(1);
		assertThat(versionIds).hasSize(25);

		String logs = output.getAll();
		assertThat(logs).doesNotContain(marker);
		assertThat(logs).doesNotContain(hex.formatHex(importKeys.get(0)));
		for (byte[] id : versionIds) {
			assertThat(logs).doesNotContain(hex.formatHex(id));
		}
		assertNoCid(logs);
	}

	private static void assertNoCid(String text) {
		assertThat(text)
				.doesNotContainPattern("\\bQm[1-9A-HJ-NP-Za-km-z]{44}\\b")
				.doesNotContainPattern("\\bbaf[a-z2-7]{50,}\\b");
	}
}
