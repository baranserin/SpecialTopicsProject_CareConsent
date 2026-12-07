package com.careconsent.gateway.access;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;
import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.auth.SessionStore;
import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ConsentChain;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.chain.ResearchRequest;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.chain.VersionAnchors;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.storage.FakeKuboNode;
import com.careconsent.gateway.storage.StoragePipeline;
import com.careconsent.gateway.storage.StoredVersion;
import com.jayway.jsonpath.JsonPath;

/**
 * Access requests, scopes and research terms over HTTP with the real security, storage, scope manifest
 * and database code, two fake Kubo nodes and a chain the test controls.
 *
 * <p>Covers TC-CON-001 C01, C02, C04 and C05 at the API, the HTTP rows of TC-CON-002 (C22 no session,
 * C23 wrong role) and the direct-call part of TC-SEC-002 (copied ids, wrong account, no session).
 * FR-14: no response of these endpoints carries a health field; the stored payloads hold a marker that
 * must never appear.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AccessEndpointsTest.ControlledChain.class)
class AccessEndpointsTest {

	static final EvmAddress PATIENT = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"); // Anvil #2

	static final EvmAddress CLINICIAN = EvmAddress.of("0x90F79bf6EB2c4f870365E785982E1f101E93b906"); // Anvil #3

	static final EvmAddress RESEARCHER = EvmAddress.of("0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"); // Anvil #4

	static final EvmAddress OTHER_PATIENT = EvmAddress.of("0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"); // Anvil #5

	static final EvmAddress OTHER_CLINICIAN = EvmAddress.of("0x976EA74026E726554dB657fA54763abd0C3a0aa9"); // Anvil #6

	static final String MARKER = "SYNTHETIC-CLINICAL-MARKER";

	static final FakeKuboNode NODE_A = start();

	static final FakeKuboNode NODE_B = start();

	static final Map<Bytes32, AnchoredVersion> REGISTERED = new ConcurrentHashMap<>();

	static final FakeConsentChain CHAIN = new FakeConsentChain(id -> Optional.ofNullable(REGISTERED.get(id)));

	@TestConfiguration
	static class ControlledChain {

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
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	SessionStore sessions;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	StoragePipeline storage;

	Bytes32 ms04;

	Bytes32 ms05;

	Bytes32 a01;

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
		Path kekDir = Files.createTempDirectory("cc-access");
		registry.add("spring.datasource.url", () -> "jdbc:h2:mem:access-endpoints;DB_CLOSE_DELAY=-1");
		registry.add("careconsent.keys.kek-path", () -> kekDir.resolve("test.kek").toString());
		registry.add("careconsent.keys.generate-if-missing", () -> "true");
		registry.add("careconsent.ipfs.node-a-api-url", NODE_A::apiUrl);
		registry.add("careconsent.ipfs.node-b-api-url", NODE_B::apiUrl);
		registry.add("careconsent.auth.roles[" + PATIENT.value() + "]", () -> "patient");
		registry.add("careconsent.auth.roles[" + OTHER_PATIENT.value() + "]", () -> "patient");
		registry.add("careconsent.auth.roles[" + CLINICIAN.value() + "]", () -> "clinician");
		registry.add("careconsent.auth.roles[" + OTHER_CLINICIAN.value() + "]", () -> "clinician");
		registry.add("careconsent.auth.roles[" + RESEARCHER.value() + "]", () -> "researcher");
	}

	@AfterAll
	static void stop() {
		NODE_A.close();
		NODE_B.close();
	}

	@BeforeEach
	void cleanState() {
		REGISTERED.clear();
		CHAIN.grants.clear();
		CHAIN.requests.clear();
		CHAIN.time.set(1_800_000_000L);
		jdbc.sql("DELETE FROM access_request").update();
		jdbc.sql("DELETE FROM research_terms").update();
		jdbc.sql("DELETE FROM scope_manifest").update();
		jdbc.sql("UPDATE storage_manifest SET replaces_version_id = NULL").update();
		jdbc.sql("DELETE FROM storage_manifest").update();
		ms04 = storeRegistered(PATIENT, "P01/ms04");
		ms05 = storeRegistered(PATIENT, "P01/ms05");
		a01 = storeRegistered(PATIENT, "P01/a01");
	}

	Bytes32 storeRegistered(EvmAddress owner, String label) {
		byte[] payload = ("{\"fixture\":\"" + label + "\",\"note\":\"" + MARKER + "\"}").getBytes(StandardCharsets.UTF_8);
		StoredVersion v = storage.store(owner, payload, "MedicationStatement", "map-v1", null);
		REGISTERED.put(v.versionId(), new AnchoredVersion(v.versionId(), owner, v.ciphertextDigest(), Bytes32.ZERO,
				1_764_000_000L, false));
		return v.versionId();
	}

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

	static String ids(Bytes32... ids) {
		return List.of(ids).stream().map(id -> "\"" + id.toHex() + "\"").collect(Collectors.joining(",", "[", "]"));
	}

	String createRequest(Bytes32... versions) throws Exception {
		String body = call(post("/api/access-requests"), CLINICIAN, Role.CLINICIAN,
				"{\"patient\":\"" + PATIENT.value() + "\",\"purpose\":\"treatment\",\"versionIds\":" + ids(versions)
						+ ",\"requestedDays\":30}")
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		assertThat(body).doesNotContain(MARKER);
		return JsonPath.read(body, "$.requestId");
	}

	String list(EvmAddress wallet, Role role) throws Exception {
		String body = call(get("/api/access-requests"), wallet, role, null).andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		assertThat(body).doesNotContain(MARKER);
		return body;
	}

	/** Plays the patient's wallet: registers the scope at the gateway, then signs grantAccess. */
	Bytes32 grant(EvmAddress grantee, Purpose purpose, long expiresAt, Bytes32... versions) throws Exception {
		String scope = call(post("/api/scopes"), PATIENT, Role.PATIENT, "{\"versionIds\":" + ids(versions) + "}")
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		Bytes32 commitment = Bytes32.fromHex(JsonPath.read(scope, "$.scopeCommitment"));
		assertThat(commitment).isEqualTo(ScopeCommitment.compute(PATIENT, List.of(versions)));
		Bytes32 grantId = OpaqueIds.newRequestId();
		CHAIN.grant(grantId, PATIENT, grantee, purpose, commitment, expiresAt);
		return grantId;
	}

	ResultActions link(String requestId, Bytes32 grantId) throws Exception {
		return call(post("/api/access-requests/" + requestId + "/grant"), PATIENT, Role.PATIENT,
				"{\"grantId\":\"" + grantId.toHex() + "\"}");
	}

	// --- TC-CON-001 at the API --------------------------------------------------------------------

	@Test
	@DisplayName("C01 a treatment request is pending and carries no clinical field")
	void c01_pendingRequest() throws Exception {
		String requestId = createRequest(ms04, ms05);

		String patientView = list(PATIENT, Role.PATIENT);
		assertThat(JsonPath.<List<String>>read(patientView, "$[*].requestId")).containsExactly(requestId);
		assertThat(JsonPath.<String>read(patientView, "$[0].status")).isEqualTo("pending");
		assertThat(JsonPath.<String>read(patientView, "$[0].requester")).isEqualTo(CLINICIAN.value());
		assertThat(JsonPath.<Integer>read(patientView, "$[0].purpose")).isEqualTo(1);
		assertThat(JsonPath.<Integer>read(patientView, "$[0].requestedDays")).isEqualTo(30);
		assertThat(JsonPath.<List<String>>read(patientView, "$[0].versionIds")).containsExactlyInAnyOrder(ms04.toHex(),
				ms05.toHex());
		assertThat(JsonPath.<String>read(patientView, "$[0].grantId")).isNull();
		assertThat(patientView).doesNotContain("summary", "recordedAt", "fhirResource");

		assertThat(JsonPath.<List<String>>read(list(CLINICIAN, Role.CLINICIAN), "$[*].status")).containsExactly("pending");
		assertThat(JsonPath.<List<String>>read(list(OTHER_PATIENT, Role.PATIENT), "$")).isEmpty();
		assertThat(JsonPath.<List<String>>read(list(OTHER_CLINICIAN, Role.CLINICIAN), "$")).isEmpty();
	}

	@Test
	@DisplayName("C02 the patient refuses: refused, once, and no grant can be linked afterwards")
	void c02_refused() throws Exception {
		String requestId = createRequest(ms04, ms05);

		call(post("/api/access-requests/" + requestId + "/refuse"), PATIENT, Role.PATIENT, null)
				.andExpect(status().isOk()).andExpect(jsonPath("$.status").value("refused"));
		call(post("/api/access-requests/" + requestId + "/refuse"), PATIENT, Role.PATIENT, null)
				.andExpect(status().isUnprocessableContent());
		Bytes32 g = grant(CLINICIAN, Purpose.TREATMENT, CHAIN.time.get() + 3600, ms04);
		link(requestId, g).andExpect(status().isUnprocessableContent());

		assertThat(JsonPath.<List<String>>read(list(CLINICIAN, Role.CLINICIAN), "$[*].status")).containsExactly("refused");
	}

	@Test
	@DisplayName("C04 the patient removes ms05 and links the confirmed grant: active for ms04 only")
	void c04_approvedSubset() throws Exception {
		String requestId = createRequest(ms04, ms05);
		Bytes32 g = grant(CLINICIAN, Purpose.TREATMENT, CHAIN.time.get() + 30L * 24 * 3600, ms04);

		link(requestId, g).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("active"))
				.andExpect(jsonPath("$.grantId").value(g.toHex()));

		String clinicianView = list(CLINICIAN, Role.CLINICIAN);
		assertThat(JsonPath.<String>read(clinicianView, "$[0].status")).isEqualTo("active");
		assertThat(JsonPath.<String>read(clinicianView, "$[0].grantId")).isEqualTo(g.toHex());
	}

	@Test
	@DisplayName("C04 adding unrequested a01 to the grant is refused: it needs a new request")
	void c04_cannotAddVersions() throws Exception {
		String requestId = createRequest(ms04, ms05);
		Bytes32 g = grant(CLINICIAN, Purpose.TREATMENT, CHAIN.time.get() + 3600, ms04, a01);

		link(requestId, g).andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.message").value("a grant may remove requested versions but not add others"));
		assertThat(JsonPath.<List<String>>read(list(PATIENT, Role.PATIENT), "$[*].status")).containsExactly("pending");
	}

	@Test
	@DisplayName("C05 the linked grant expires, or is revoked: status follows the chain")
	void c05_expiredAndRevoked() throws Exception {
		String requestId = createRequest(ms04);
		long expiresAt = CHAIN.time.get() + 3600;
		Bytes32 g = grant(CLINICIAN, Purpose.TREATMENT, expiresAt, ms04);
		link(requestId, g).andExpect(status().isOk());

		CHAIN.time.set(expiresAt);
		assertThat(JsonPath.<List<String>>read(list(CLINICIAN, Role.CLINICIAN), "$[*].status")).containsExactly("expired");

		CHAIN.time.set(expiresAt - 10);
		CHAIN.revoke(g);
		assertThat(JsonPath.<List<String>>read(list(PATIENT, Role.PATIENT), "$[*].status")).containsExactly("revoked");
	}

	@Test
	@DisplayName("a grant to another clinician, for research, or of another patient cannot be linked")
	void linkingChecksTheGrant() throws Exception {
		String requestId = createRequest(ms04, ms05);

		link(requestId, grant(OTHER_CLINICIAN, Purpose.TREATMENT, CHAIN.time.get() + 3600, ms04))
				.andExpect(status().isUnprocessableContent());
		link(requestId, grant(CLINICIAN, Purpose.RESEARCH, CHAIN.time.get() + 3600, ms05))
				.andExpect(status().isUnprocessableContent());
		link(requestId, OpaqueIds.newRequestId()).andExpect(status().isUnprocessableContent());

		Bytes32 unregistered = OpaqueIds.newRequestId();
		// a commitment the patient never registered at /api/scopes
		CHAIN.grant(unregistered, PATIENT, CLINICIAN, Purpose.TREATMENT, ScopeCommitment.compute(PATIENT, List.of(ms04, ms05)),
				CHAIN.time.get() + 3600);
		link(requestId, unregistered).andExpect(status().isUnprocessableContent());
	}

	@Test
	@DisplayName("invalid treatment requests are refused before anything is stored")
	void createValidation() throws Exception {
		String versions = ids(ms04);
		call(post("/api/access-requests"), CLINICIAN, Role.CLINICIAN, "{\"patient\":\"" + RESEARCHER.value()
				+ "\",\"versionIds\":" + versions + ",\"requestedDays\":30}").andExpect(status().isUnprocessableContent());
		call(post("/api/access-requests"), CLINICIAN, Role.CLINICIAN, "{\"patient\":\"" + PATIENT.value()
				+ "\",\"versionIds\":" + versions + ",\"requestedDays\":0}").andExpect(status().isUnprocessableContent());
		call(post("/api/access-requests"), CLINICIAN, Role.CLINICIAN, "{\"patient\":\"" + PATIENT.value()
				+ "\",\"purpose\":\"research\",\"versionIds\":" + versions + ",\"requestedDays\":30}")
				.andExpect(status().isUnprocessableContent());
		call(post("/api/access-requests"), CLINICIAN, Role.CLINICIAN, "{\"patient\":\"" + PATIENT.value()
				+ "\",\"versionIds\":[],\"requestedDays\":30}").andExpect(status().isUnprocessableContent());
		call(post("/api/access-requests"), CLINICIAN, Role.CLINICIAN, "{\"patient\":\"" + PATIENT.value()
				+ "\",\"versionIds\":" + ids(ms04, ms04) + ",\"requestedDays\":30}").andExpect(status().isUnprocessableContent());

		assertThat(jdbc.sql("SELECT COUNT(*) FROM access_request").query(Long.class).single()).isZero();
	}

	@Test
	@DisplayName("a scope over another patient's or a retired version is refused")
	void scopeRegistrationChecksVersions() throws Exception {
		Bytes32 foreign = storeRegistered(OTHER_PATIENT, "P02/ms01");
		call(post("/api/scopes"), PATIENT, Role.PATIENT, "{\"versionIds\":" + ids(ms04, foreign) + "}")
				.andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("DENIED"));

		AnchoredVersion live = REGISTERED.get(ms05);
		REGISTERED.put(ms05, new AnchoredVersion(ms05, PATIENT, live.ciphertextDigest(), Bytes32.ZERO, 1, true));
		call(post("/api/scopes"), PATIENT, Role.PATIENT, "{\"versionIds\":" + ids(ms05) + "}")
				.andExpect(status().isUnprocessableContent());
	}

	// --- TC-CON-002 HTTP rows and TC-SEC-002 direct calls --------------------------------------------

	@Test
	@DisplayName("C22 no session: every access endpoint is rejected before touching data")
	void c22_noSession() throws Exception {
		String requestId = createRequest(ms04);
		call(get("/api/access-requests"), null, null, null).andExpect(status().isUnauthorized());
		call(post("/api/access-requests"), null, null, "{}").andExpect(status().isUnauthorized());
		call(post("/api/access-requests/" + requestId + "/refuse"), null, null, null).andExpect(status().isUnauthorized());
		call(post("/api/access-requests/" + requestId + "/grant"), null, null, "{}").andExpect(status().isUnauthorized());
		call(post("/api/scopes"), null, null, "{\"versionIds\":" + ids(ms04) + "}").andExpect(status().isUnauthorized());
		call(post("/api/research-requests/" + requestId + "/terms"), null, null, "{}").andExpect(status().isUnauthorized());

		assertThat(JsonPath.<List<String>>read(list(PATIENT, Role.PATIENT), "$[*].status")).containsExactly("pending");
	}

	@Test
	@DisplayName("C23 wrong role: a researcher or patient cannot act as clinician, a clinician not as patient")
	void c23_wrongRole() throws Exception {
		String requestId = createRequest(ms04);
		String body = "{\"patient\":\"" + PATIENT.value() + "\",\"versionIds\":" + ids(ms04) + ",\"requestedDays\":30}";
		call(post("/api/access-requests"), RESEARCHER, Role.RESEARCHER, body).andExpect(status().isForbidden());
		call(post("/api/access-requests"), PATIENT, Role.PATIENT, body).andExpect(status().isForbidden());
		call(post("/api/access-requests/" + requestId + "/refuse"), CLINICIAN, Role.CLINICIAN, null)
				.andExpect(status().isForbidden());
		call(post("/api/scopes"), CLINICIAN, Role.CLINICIAN, "{\"versionIds\":" + ids(ms04) + "}")
				.andExpect(status().isForbidden());
		call(post("/api/research-requests/" + requestId + "/terms"), CLINICIAN, Role.CLINICIAN, "{}")
				.andExpect(status().isForbidden());

		assertThat(JsonPath.<List<String>>read(list(PATIENT, Role.PATIENT), "$[*].status")).containsExactly("pending");
	}

	@Test
	@DisplayName("TC-SEC-002 copied request id: another patient cannot refuse or approve it, and learns nothing")
	void sec002_copiedRequestId() throws Exception {
		String requestId = createRequest(ms04);

		call(post("/api/access-requests/" + requestId + "/refuse"), OTHER_PATIENT, Role.PATIENT, null)
				.andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("DENIED"));
		call(post("/api/access-requests/" + OpaqueIds.newAccessRequestId().toHex() + "/refuse"), OTHER_PATIENT,
				Role.PATIENT, null).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("DENIED"));
		call(post("/api/access-requests/" + requestId + "/grant"), OTHER_PATIENT, Role.PATIENT,
				"{\"grantId\":\"" + OpaqueIds.newRequestId().toHex() + "\"}").andExpect(status().isForbidden());

		assertThat(JsonPath.<List<String>>read(list(PATIENT, Role.PATIENT), "$[*].status")).containsExactly("pending");
	}

	// --- research terms (K3) -------------------------------------------------------------------------

	Bytes32 fund(EvmAddress researcher, Bytes32... versions) {
		Bytes32 requestId = OpaqueIds.newRequestId();
		CHAIN.requests.put(requestId, new ResearchRequest(requestId, researcher, PATIENT,
				ScopeCommitment.compute(PATIENT, List.of(versions)), BigInteger.TEN, CHAIN.time.get(),
				CHAIN.time.get() + 7L * 24 * 3600, RequestStatus.FUNDED, Bytes32.ZERO, 0));
		return requestId;
	}

	ResultActions terms(Bytes32 requestId, EvmAddress researcher, String fields, Bytes32... versions) throws Exception {
		return call(post("/api/research-requests/" + requestId.toHex() + "/terms"), researcher, Role.RESEARCHER,
				"{\"studyPurpose\":\"Synthetic medication-use study\",\"fields\":" + fields + ",\"versionIds\":"
						+ ids(versions) + "}");
	}

	@Test
	@DisplayName("research terms bind to the funded request, are immutable, and reach the patient's list")
	void researchTermsAreBoundAndImmutable() throws Exception {
		Bytes32 requestId = fund(RESEARCHER, ms04);
		String approved = "[\"medicationCodeableConcept\",\"effectivePeriod\"]";

		terms(requestId, RESEARCHER, approved, ms04).andExpect(status().isOk())
				.andExpect(jsonPath("$.kind").value("research")).andExpect(jsonPath("$.status").value("funded"))
				.andExpect(jsonPath("$.purpose").value(2)).andExpect(jsonPath("$.fee").value("10"))
				.andExpect(jsonPath("$.versionIds[0]").value(ms04.toHex()));
		terms(requestId, RESEARCHER, "[\"effectivePeriod\",\"medicationCodeableConcept\"]", ms04).andExpect(status().isOk());
		terms(requestId, RESEARCHER, "[\"medicationCodeableConcept\",\"effectivePeriod\",\"status\"]", ms04)
				.andExpect(status().isForbidden());

		String patientView = list(PATIENT, Role.PATIENT);
		assertThat(JsonPath.<List<String>>read(patientView, "$[*].studyPurpose"))
				.containsExactly("Synthetic medication-use study");
		assertThat(JsonPath.<List<String>>read(patientView, "$[0].fields")).containsExactly("effectivePeriod",
				"medicationCodeableConcept");
		assertThat(JsonPath.<List<String>>read(list(RESEARCHER, Role.RESEARCHER), "$[*].requestId"))
				.containsExactly(requestId.toHex());

		CHAIN.requests.computeIfPresent(requestId, (k, r) -> new ResearchRequest(k, r.researcher(), r.patient(),
				r.scopeCommitment(), r.fee(), r.fundedAt(), r.expiresAt(), RequestStatus.REFUSED, Bytes32.ZERO, 0));
		assertThat(JsonPath.<List<String>>read(list(PATIENT, Role.PATIENT), "$[*].status")).containsExactly("refused");
	}

	@Test
	@DisplayName("research terms are refused for identifiers, other versions, other researchers and unfunded requests")
	void researchTermsValidation() throws Exception {
		Bytes32 requestId = fund(RESEARCHER, ms04);
		String ok = "[\"medicationCodeableConcept\"]";

		terms(requestId, RESEARCHER, "[\"subject\"]", ms04).andExpect(status().isUnprocessableContent());
		terms(requestId, RESEARCHER, "[\"identifier\"]", ms04).andExpect(status().isUnprocessableContent());
		terms(requestId, RESEARCHER, ok, ms04, ms05).andExpect(status().isUnprocessableContent());
		terms(requestId, OTHER_CLINICIAN, ok, ms04).andExpect(status().isForbidden());
		terms(OpaqueIds.newRequestId(), RESEARCHER, ok, ms04).andExpect(status().isForbidden());

		Bytes32 refused = fund(RESEARCHER, ms05);
		CHAIN.requests.computeIfPresent(refused, (k, r) -> new ResearchRequest(k, r.researcher(), r.patient(),
				r.scopeCommitment(), r.fee(), r.fundedAt(), r.expiresAt(), RequestStatus.REFUSED, Bytes32.ZERO, 0));
		terms(refused, RESEARCHER, ok, ms05).andExpect(status().isUnprocessableContent());

		assertThat(jdbc.sql("SELECT COUNT(*) FROM research_terms").query(Long.class).single()).isZero();
	}
}
