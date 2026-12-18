package com.careconsent.gateway.release;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigInteger;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.chain.ChainRevertException;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.chain.ResearchRequest;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.release.FakeReleaseAnchors.Mode;
import com.jayway.jsonpath.JsonPath;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * {@code POST /api/research/exports} and its settlement end to end: the gateway rows of TC-RES-001 (R01,
 * R03–R07, R09, R10; R02 and R08 have no gateway path and stay contract-level evidence), TC-RES-002 P01–P05,
 * TC-ERR-002 (uncertain settlement) and TC-ERR-003 (interrupted export, K4: no settlement).
 */
class ResearchExportEndpointsTest extends ReleaseTestSupport {

	static final BigInteger F = BigInteger.TEN;

	static final List<String> FIELDS = List.of("effectivePeriod", "medicationCodeableConcept", "status");

	static final String MARKER = "SYNTHETIC-DIRECT-IDENTIFIER-7731";

	Bytes32 ms04;

	@org.springframework.beans.factory.annotation.Autowired
	com.careconsent.gateway.storage.StoragePipeline storage;

	/** P01 is re-imported with a direct identifier planted in ms04 (TC-RES-002 P01). */
	@BeforeEach
	void plantIdentifier() {
		jdbc.sql("DELETE FROM patient_binding").update();
		jdbc.sql("DELETE FROM storage_manifest").update();
		REGISTERED.clear();
		versions.clear();
		labels.clear();
		importAndRegister(PATIENT, "P01", bundle -> {
			for (JsonNode entry : bundle.get("entry")) {
				ObjectNode r = (ObjectNode) entry.get("resource");
				if ("ms04".equals(r.get("id").asString())) {
					r.putArray("identifier").addObject().put("system", "urn:synthetic:mrn").put("value", MARKER);
					((ObjectNode) r.get("subject")).put("display", MARKER);
					((ObjectNode) r.get("medicationCodeableConcept")).put("text", MARKER);
					ArrayNode note = r.putArray("note");
					note.addObject().put("text", MARKER);
				}
			}
			return bundle;
		});
		ms04 = versions.get("P01/ms04");
	}

	ResultActions export(Bytes32 requestId, Bytes32 grantId, String extra) throws Exception {
		return call(post("/api/research/exports"), RESEARCHER, Role.RESEARCHER, "{\"requestId\":\"" + requestId.toHex()
				+ "\",\"grantId\":\"" + grantId.toHex() + "\"" + (extra == null ? "" : "," + extra) + "}");
	}

	ResultActions settle(String releaseId) throws Exception {
		return call(post("/api/research/exports/" + releaseId + "/settlement"), RESEARCHER, Role.RESEARCHER, null);
	}

	RequestStatus requestStatus(Bytes32 requestId) {
		return CHAIN.requests.get(requestId).status();
	}

	// --- R01 / P01 nominal -------------------------------------------------------------------------

	@Test
	@DisplayName("R01/P01 approved export: only approved fields of ms04, no direct identifier, one credit of F after the response")
	void nominal() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 7 * 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 7 * 86_400L, List.of(ms04));

		assertThat(new String(storage.load(ms04).plaintext(), java.nio.charset.StandardCharsets.UTF_8))
				.as("the stored source really carries the planted identifier").contains(MARKER);

		String body = export(requestId, grantId, null).andExpect(status().isOk()).andReturn().getResponse()
				.getContentAsString();

		assertThat(body).doesNotContain(MARKER, "subject", "identifier", "note", "Patient/P01", "rdfTurtle");
		List<Map<String, Object>> records = JsonPath.read(body, "$.records");
		assertThat(records).hasSize(1);
		assertThat(records.get(0).keySet()).containsExactly("version", "resourceType", "effectivePeriod",
				"medicationCodeableConcept", "status");
		assertThat(JsonPath.<String>read(body, "$.records[0].version")).isEqualTo(ms04.toHex());
		assertThat(JsonPath.<String>read(body, "$.records[0].medicationCodeableConcept.coding[0].code")).isEqualTo("J01XE01");
		assertThat(JsonPath.<String>read(body, "$.studyPurpose")).isEqualTo(STUDY);

		String releaseId = JsonPath.read(body, "$.releaseId");
		assertThat(ANCHORS.calls).containsExactly("recordRelease " + releaseId,
				"settleResearch " + requestId.toHex() + " " + releaseId);
		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F);
		assertThat(ANCHORS.settlementEvents).containsExactly(Bytes32.fromHex(releaseId));
		assertThat(requestStatus(requestId)).isEqualTo(RequestStatus.SETTLED);
		assertThat(jdbc.sql("SELECT settlement_state FROM release_receipt").query(String.class).single()).isEqualTo("SETTLED");
		assertThat(jdbc.sql("SELECT delivery_status FROM release_receipt").query(String.class).single()).isEqualTo("RELEASED");
	}

	// --- TC-RES-001 denials ---------------------------------------------------------------------------

	void assertNothingPaid(Bytes32 requestId) {
		assertThat(ANCHORS.balance(PATIENT)).isZero();
		assertThat(ANCHORS.settlementEvents).isEmpty();
		assertThat(ANCHORS.releases).isEmpty();
		assertThat(TRANSMITTER.anchoredAtFirstByte).isEmpty();
		if (requestId != null && CHAIN.requests.containsKey(requestId)) {
			assertThat(requestStatus(requestId)).isNotEqualTo(RequestStatus.SETTLED);
		}
	}

	@Test
	@DisplayName("R03 the patient refused the request before expiry: export DENIED, no credit")
	void r03_refused() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));
		ResearchRequest r = CHAIN.requests.get(requestId);
		CHAIN.requests.put(requestId, new ResearchRequest(requestId, r.researcher(), r.patient(), r.scopeCommitment(),
				r.fee(), r.fundedAt(), r.expiresAt(), RequestStatus.REFUSED, Bytes32.ZERO, 0));

		export(requestId, grantId, null).andExpect(status().isForbidden()).andExpect(jsonPath("$.records").doesNotExist());
		assertNothingPaid(requestId);
	}

	@Test
	@DisplayName("R04a at chain time = request expiry (grant still valid): export DENIED, settlement of an earlier release reverts RequestIsExpired")
	void r04a_requestExpiry() throws Exception {
		long requestExpiry = NOW + 3_600;
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, requestExpiry);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));
		Bytes32 earlier = recordUnsettledRelease(requestId, grantId);

		CHAIN.time.set(requestExpiry);
		export(requestId, grantId, null).andExpect(status().isForbidden());
		assertThatThrownBy(() -> ANCHORS.settleResearch(requestId, earlier)).isInstanceOf(ChainRevertException.class)
				.extracting(ex -> ((ChainRevertException) ex).errorName()).isEqualTo("RequestIsExpired");
		assertThat(ANCHORS.balance(PATIENT)).isZero();
		assertThat(ANCHORS.settlementEvents).isEmpty();
	}

	@Test
	@DisplayName("R04b at chain time = grant expiry (request still funded): export DENIED, settlement reverts GrantIsExpired")
	void r04b_grantExpiry() throws Exception {
		long grantExpiry = NOW + 3_600;
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, grantExpiry, List.of(ms04));
		Bytes32 earlier = recordUnsettledRelease(requestId, grantId);

		CHAIN.time.set(grantExpiry);
		export(requestId, grantId, null).andExpect(status().isForbidden());
		assertThatThrownBy(() -> ANCHORS.settleResearch(requestId, earlier)).isInstanceOf(ChainRevertException.class)
				.extracting(ex -> ((ChainRevertException) ex).errorName()).isEqualTo("GrantIsExpired");
		assertThat(ANCHORS.balance(PATIENT)).isZero();
	}

	/** An eligible export whose transmission broke: anchored, delivery unconfirmed, settlement withheld. */
	Bytes32 recordUnsettledRelease(Bytes32 requestId, Bytes32 grantId) throws Exception {
		TRANSMITTER.breakAfterFirstBytes = true;
		export(requestId, grantId, null);
		TRANSMITTER.breakAfterFirstBytes = false;
		assertThat(ANCHORS.releases).hasSize(1);
		assertThat(ANCHORS.settlementEvents).isEmpty();
		return ANCHORS.releases.keySet().iterator().next();
	}

	@Test
	@DisplayName("R05/TC-RES-002 a Treatment grant never authorises a research export")
	void r05_treatmentGrant() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 treatment = grant(PATIENT, RESEARCHER, Purpose.TREATMENT, NOW + 86_400L, List.of(ms04));
		export(requestId, treatment, null).andExpect(status().isForbidden());
		assertNothingPaid(requestId);
	}

	@Test
	@DisplayName("R06 a Research grant over another scope than the funded request is DENIED")
	void r06_scopeMismatch() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 wider = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04, versions.get("P01/ms05")));
		export(requestId, wider, null).andExpect(status().isForbidden());
		assertNothingPaid(requestId);
	}

	@Test
	@DisplayName("R07 at the gateway: a release that was never anchored cannot be settled")
	void r07_unattested() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));
		ANCHORS.recordMode.set(Mode.TIMEOUT);
		export(requestId, grantId, null).andExpect(status().isServiceUnavailable());
		String releaseId = jdbc.sql("SELECT release_id FROM release_receipt").query(byte[].class).optional()
				.map(b -> Bytes32.of(b).toHex()).orElseThrow();
		ANCHORS.recordMode.set(Mode.NORMAL);

		settle(releaseId).andExpect(status().isForbidden());
		assertThat(ANCHORS.calls).noneMatch(c -> c.startsWith("settleResearch"));
		assertThatThrownBy(() -> ANCHORS.settleResearch(requestId, Bytes32.fromHex(releaseId)))
				.extracting(ex -> ((ChainRevertException) ex).errorName()).isEqualTo("ReleaseNotAttested");
		assertThat(ANCHORS.balance(PATIENT)).isZero();
	}

	@Test
	@DisplayName("R09a/b and R10 duplicates: a retry reconciles without paying, a reused release or second release is refused")
	void r09r10_duplicates() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));
		String releaseId = JsonPath.read(export(requestId, grantId, null).andExpect(status().isOk()).andReturn()
				.getResponse().getContentAsString(), "$.releaseId");
		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F);
		int callsAfterFirst = ANCHORS.calls.size();

		// R09a through the gateway: the chain already shows the release as settled, so no transaction is sent.
		settle(releaseId).andExpect(status().isOk()).andExpect(jsonPath("$.settlement").value("settled"));
		assertThat(ANCHORS.calls).hasSize(callsAfterFirst);
		// R09a at the contract: the same pair again.
		assertThatThrownBy(() -> ANCHORS.settleResearch(requestId, Bytes32.fromHex(releaseId)))
				.extracting(ex -> ((ChainRevertException) ex).errorName()).isEqualTo("ReleaseAlreadySettled");
		// R09b: the same release against another funded request with matching parties and scope.
		Bytes32 second = OpaqueIds.newRequestId();
		CHAIN.requests.put(second, new ResearchRequest(second, RESEARCHER, PATIENT, ScopeCommitment.compute(PATIENT,
				List.of(ms04)), F, NOW, NOW + 86_400L, RequestStatus.FUNDED, Bytes32.ZERO, 0));
		assertThatThrownBy(() -> ANCHORS.settleResearch(second, Bytes32.fromHex(releaseId)))
				.extracting(ex -> ((ChainRevertException) ex).errorName()).isEqualTo("ReleaseAlreadySettled");
		// R10: a new export for the settled request is refused before anything is decrypted or anchored.
		export(requestId, grantId, null).andExpect(status().isForbidden());

		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F);
		assertThat(ANCHORS.settlementEvents).containsExactly(Bytes32.fromHex(releaseId));
		assertThat(ANCHORS.releases).hasSize(1);
	}

	// --- TC-RES-002 -------------------------------------------------------------------------------

	@Test
	@DisplayName("TC-RES-002 P02 changed purpose, P03 extra field, P04 another patient's version: DENIED, nothing paid")
	void termsCannotChange() throws Exception {
		importAndRegister(PATIENT_P02, "P02", b -> b);
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));

		export(requestId, grantId, "\"studyPurpose\":\"A different study about something else\"")
				.andExpect(status().isForbidden());
		export(requestId, grantId, "\"fields\":[\"effectivePeriod\",\"medicationCodeableConcept\",\"status\",\"category\"]")
				.andExpect(status().isForbidden());
		export(requestId, grantId, "\"fields\":[\"subject\"]").andExpect(status().isForbidden());
		export(requestId, grantId, "\"versionIds\":" + json(List.of(ms04, versions.get("P02/ms01"))))
				.andExpect(status().isForbidden());
		assertNothingPaid(requestId);

		// The same terms stated explicitly are accepted.
		export(requestId, grantId, "\"studyPurpose\":\"" + STUDY + "\",\"fields\":[\"status\",\"effectivePeriod\","
				+ "\"medicationCodeableConcept\"],\"versionIds\":" + json(List.of(ms04))).andExpect(status().isOk());
		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F);
	}

	@Test
	@DisplayName("TC-RES-002 P05 no research decision yet: the researcher sees the funded request, no export or settlement")
	void noDecision() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		export(requestId, OpaqueIds.newRequestId(), null).andExpect(status().isForbidden());
		String list = call(get("/api/access-requests"), RESEARCHER, Role.RESEARCHER, null).andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		assertThat(JsonPath.<List<String>>read(list, "$[*].status")).containsExactly("funded");
		assertNothingPaid(requestId);
	}

	@Test
	@DisplayName("only the researcher who funded the request can export it; other roles are refused")
	void ownership() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));
		String body = "{\"requestId\":\"" + requestId.toHex() + "\",\"grantId\":\"" + grantId.toHex() + "\"}";
		call(post("/api/research/exports"), CLINICIAN, Role.CLINICIAN, body).andExpect(status().isForbidden());
		call(post("/api/research/exports"), PATIENT, Role.PATIENT, body).andExpect(status().isForbidden());
		call(post("/api/research/exports"), RESEARCHER, Role.RESEARCHER,
				"{\"requestId\":\"" + requestId.toHex() + "\",\"grantId\":\"" + grantId.toHex() + "\",\"query\":\"x\"}")
				.andExpect(status().isUnprocessableContent());
		assertNothingPaid(requestId);
	}

	// --- TC-ERR-002 / TC-ERR-003 --------------------------------------------------------------------

	@Test
	@DisplayName("TC-ERR-003 an interrupted export stays delivery-unconfirmed and is never settled (K4)")
	void interruptedExport() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));
		Bytes32 releaseId = recordUnsettledRelease(requestId, grantId);

		assertThat(jdbc.sql("SELECT delivery_status FROM release_receipt").query(String.class).single())
				.isEqualTo("DELIVERY_UNCONFIRMED");
		assertThat(jdbc.sql("SELECT settlement_state FROM release_receipt").query(String.class).single())
				.isEqualTo("WITHHELD");
		settle(releaseId.toHex()).andExpect(status().isForbidden());
		assertThat(ANCHORS.calls).noneMatch(c -> c.startsWith("settleResearch"));
		assertThat(ANCHORS.balance(PATIENT)).isZero();
		assertThat(requestStatus(requestId)).isEqualTo(RequestStatus.FUNDED);
	}

	@Test
	@DisplayName("TC-ERR-002 uncertain settlement: the retry finds the credit on chain and sends no second transaction")
	void uncertainSettlement() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));
		ANCHORS.settleMode.set(Mode.TIMEOUT_AFTER_MINING);
		String releaseId = JsonPath.read(export(requestId, grantId, null).andExpect(status().isOk()).andReturn()
				.getResponse().getContentAsString(), "$.releaseId");
		assertThat(jdbc.sql("SELECT settlement_state FROM release_receipt").query(String.class).single())
				.isEqualTo("UNCERTAIN");
		ANCHORS.settleMode.set(Mode.NORMAL);
		long settleCalls = ANCHORS.calls.stream().filter(c -> c.startsWith("settleResearch")).count();

		settle(releaseId).andExpect(status().isOk()).andExpect(jsonPath("$.settlement").value("settled"))
				.andExpect(jsonPath("$.deliveryStatus").value("released"));

		assertThat(ANCHORS.calls.stream().filter(c -> c.startsWith("settleResearch")).count()).isEqualTo(settleCalls);
		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F);
		assertThat(ANCHORS.settlementEvents).hasSize(1);
	}

	@Test
	@DisplayName("TC-ERR-002 a settlement whose transaction never got through is retried once, safely")
	void failedSettlementRetried() throws Exception {
		Bytes32 requestId = fundResearch(List.of(ms04), FIELDS, NOW + 86_400L);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 86_400L, List.of(ms04));
		ANCHORS.settleMode.set(Mode.TIMEOUT);
		String releaseId = JsonPath.read(export(requestId, grantId, null).andExpect(status().isOk()).andReturn()
				.getResponse().getContentAsString(), "$.releaseId");
		assertThat(ANCHORS.balance(PATIENT)).isZero();
		ANCHORS.settleMode.set(Mode.NORMAL);

		settle(releaseId).andExpect(status().isOk()).andExpect(jsonPath("$.settlement").value("settled"));
		settle(releaseId).andExpect(status().isOk()).andExpect(jsonPath("$.settlement").value("settled"));

		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F);
		assertThat(ANCHORS.settlementEvents).hasSize(1);
	}

	// --- S9 per-request research consent isolation ---------------------------------------------------

	@Test
	@DisplayName("S9 two same-scope research requests with different purposes and fields: A's grant cannot be reused for B; B requires its own grant")
	void sameScopeRequestsRequireSeparateGrants() throws Exception {
		String purposeA = "Antibiotic status audit study A";
		List<String> fieldsA = List.of("status");
		String purposeB = "Antibiotic medication and period study B";
		List<String> fieldsB = List.of("effectivePeriod", "medicationCodeableConcept", "status");

		Bytes32 requestA = fundResearch(List.of(ms04), purposeA, fieldsA, NOW + 7 * 86_400L);
		Bytes32 requestB = fundResearch(List.of(ms04), purposeB, fieldsB, NOW + 7 * 86_400L);
		assertThat(requestA).isNotEqualTo(requestB);

		// Patient approves only A with grantA.
		Bytes32 grantA = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 7 * 86_400L, List.of(ms04));

		String bodyA = export(requestA, grantA, null).andExpect(status().isOk()).andReturn().getResponse()
				.getContentAsString();
		String releaseA = JsonPath.read(bodyA, "$.releaseId");
		List<Map<String, Object>> recordsA = JsonPath.read(bodyA, "$.records");
		assertThat(recordsA).hasSize(1);
		assertThat(recordsA.get(0).keySet()).containsExactly("version", "resourceType", "status");
		assertThat(JsonPath.<String>read(bodyA, "$.studyPurpose")).isEqualTo(purposeA);
		assertThat(requestStatus(requestA)).isEqualTo(RequestStatus.SETTLED);
		assertThat(requestStatus(requestB)).isEqualTo(RequestStatus.FUNDED);
		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F);
		assertThat(ANCHORS.settlementEvents).containsExactly(Bytes32.fromHex(releaseA));

		// Reusing grantA for B must be denied: no export, no receipt, no second payment.
		long receiptsAfterA = receiptRows();
		export(requestB, grantA, null)
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"))
				.andExpect(jsonPath("$.records").doesNotExist());
		assertThat(receiptRows()).isEqualTo(receiptsAfterA);
		assertThat(ANCHORS.releases).hasSize(1);
		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F);
		assertThat(ANCHORS.settlementEvents).containsExactly(Bytes32.fromHex(releaseA));
		assertThat(requestStatus(requestB)).isEqualTo(RequestStatus.FUNDED);

		// Patient separately approves B with grantB: B runs with B's own terms and pays a second fee.
		Bytes32 grantB = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, NOW + 7 * 86_400L, List.of(ms04));
		assertThat(grantB).isNotEqualTo(grantA);

		String bodyB = export(requestB, grantB, null).andExpect(status().isOk()).andReturn().getResponse()
				.getContentAsString();
		String releaseB = JsonPath.read(bodyB, "$.releaseId");
		assertThat(releaseB).isNotEqualTo(releaseA);
		List<Map<String, Object>> recordsB = JsonPath.read(bodyB, "$.records");
		assertThat(recordsB).hasSize(1);
		assertThat(recordsB.get(0).keySet()).containsExactly("version", "resourceType", "effectivePeriod",
				"medicationCodeableConcept", "status");
		assertThat(JsonPath.<String>read(bodyB, "$.studyPurpose")).isEqualTo(purposeB);
		assertThat(bodyB).doesNotContain(MARKER, "subject", "identifier", "note");
		assertThat(requestStatus(requestB)).isEqualTo(RequestStatus.SETTLED);
		assertThat(receiptRows()).isEqualTo(2);
		assertThat(ANCHORS.releases).hasSize(2);
		assertThat(ANCHORS.balance(PATIENT)).isEqualTo(F.multiply(BigInteger.TWO));
		assertThat(ANCHORS.settlementEvents).containsExactly(Bytes32.fromHex(releaseA), Bytes32.fromHex(releaseB));
	}
}
