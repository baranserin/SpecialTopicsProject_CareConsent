package com.careconsent.gateway.release;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.UnaryOperator;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.keys.KeyServiceException;
import com.careconsent.gateway.release.FakeReleaseAnchors.Mode;
import com.careconsent.gateway.release.ReleasePipeline.Stage;
import com.careconsent.gateway.semantic.FhirRdfMapper;
import com.careconsent.gateway.semantic.QueryServiceTestAccess;
import com.careconsent.gateway.storage.KuboFaults;
import com.jayway.jsonpath.JsonPath;

import tools.jackson.databind.JsonNode;

/**
 * {@code POST /api/queries/{templateId}} end to end: TC-QRY-001 through the gateway, TC-QRY-002 Q01–Q08,
 * TC-QRY-003 dataset lifecycle, revoke-before-final-check, TC-AUD-001 (anchor before the first byte, exact
 * commitment) and TC-ERR-001 F01/F02/F04/F06/F07/F08.
 */
class QueryReleaseEndpointsTest extends ReleaseTestSupport {

	static final long LATER = NOW + 30 * 86_400L;

	static final String FIXTURE_END = "2026-12-01T00:00:00Z";

	// --- TC-QRY-001 through the gateway ------------------------------------------------------------

	JsonNode fixture(String id) throws Exception {
		JsonNode all = JSON.readTree(java.nio.file.Files.readString(REPO.resolve("semantic/queries/fixtures/query-fixtures.json")));
		for (JsonNode f : all) {
			if (id.equals(f.get("id").asString())) {
				return f;
			}
		}
		throw new IllegalArgumentException(id);
	}

	/**
	 * The cases whose window is the full year ending at the S6 evaluation time, or that have no window: the
	 * API takes a {@code windowEnd} but never a start, so QF04, QF09 and QF10 (shorter windows) run at the
	 * template boundary in {@code QueryServiceTest}.
	 */
	@ParameterizedTest(name = "{0}")
	@ValueSource(strings = { "QF01", "QF02", "QF03", "QF05", "QF06", "QF07", "QF08" })
	@DisplayName("TC-QRY-001 the gateway answers each fixture with exactly the expected versions, in order")
	void fixturesThroughTheGateway(String id) throws Exception {
		JsonNode f = fixture(id);
		String patient = f.get("patient").asString();
		EvmAddress owner = PATIENT;
		if ("P03".equals(patient)) {
			importAndRegister(PATIENT_P03, "P03", UnaryOperator.identity());
			owner = PATIENT_P03;
		}
		importAndRegister(PATIENT_P02, "P02", UnaryOperator.identity()); // another patient's data stays present
		List<Bytes32> scope;
		if ("all".equals(f.get("grant").get("mode").asString())) {
			scope = all(patient);
		}
		else {
			List<String> granted = new ArrayList<>();
			f.get("grant").get("versions").forEach(v -> granted.add(v.asString()));
			scope = ids(granted.toArray(String[]::new));
		}
		Bytes32 grantId = grant(owner, CLINICIAN, Purpose.TREATMENT, LATER, scope);
		List<String> expected = new ArrayList<>();
		f.get("expected").forEach(e -> expected.add(e.asString()));

		String body = query(f.get("template").asString(), CLINICIAN, grantId, owner, f.has("window") ? FIXTURE_END : null)
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();

		assertThat(rowLabels(body)).containsExactlyElementsOf(expected);
		assertThat(JsonPath.<String>read(body, "$.code")).isEqualTo(expected.isEmpty() ? "NO_MATCH" : "OK");
		assertThat(JsonPath.<List<String>>read(body, "$.provenance.used")).containsExactlyInAnyOrderElementsOf(
				scope.stream().map(Bytes32::toHex).toList());
		assertThat(body).doesNotContain("P02", "subject", "fhirResource", "rdfTurtle");
		if (f.has("window")) {
			assertThat(JsonPath.<String>read(body, "$.window.start")).isEqualTo("2025-12-01T00:00:00Z");
		}
	}

	@Test
	@DisplayName("K2 without windowEnd the window ends at the start of the current chain day")
	void chainTimeWindow() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		query("T1", CLINICIAN, grantId, PATIENT, null).andExpect(status().isOk())
				.andExpect(jsonPath("$.window.start").value("2025-12-07T00:00:00Z"))
				.andExpect(jsonPath("$.window.end").value("2026-12-07T00:00:00Z"));
	}

	// --- TC-QRY-002 ---------------------------------------------------------------------------------

	@Test
	@DisplayName("TC-QRY-002 Q01–Q05 invalid inputs are rejected before consent, decryption or Jena")
	void invalidInputsNeverRun() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		long opened = queries.datasetsOpened();
		String grant = "\"grantId\":\"" + grantId.toHex() + "\",\"patient\":\"" + PATIENT.value() + "\"";
		String[][] variants = {
				{ "Q01", "T9", "{" + grant + "}" },
				{ "Q02", "T1", "{" + grant + ",\"query\":\"SELECT * WHERE { ?s ?p ?o }\"}" },
				{ "Q03", "T1", "{" + grant + ",\"update\":\"DELETE WHERE { ?s ?p ?o }\"}" },
				{ "Q04", "T1", "{" + grant + ",\"sparql\":\"SELECT * { SERVICE <http://example.org/sparql> { ?s ?p ?o } }\"}" },
				{ "Q05", "T1", "{\"grantId\":\"" + grantId.toHex() + "\"}" },
				{ "Q05", "T1", "{" + grant + ",\"windowEnd\":\"2026-13-01T00:00:00Z\"}" },
				{ "Q05", "T1", "{" + grant + ",\"windowEnd\":\"2026-12-01T10:00:00Z\"}" },
				{ "Q05", "T2", "{" + grant + ",\"windowEnd\":\"2026-12-01T00:00:00Z\"}" },
				{ "Q05", "t1", "{" + grant + "}" } };
		for (String[] v : variants) {
			call(post("/api/queries/" + v[1]), CLINICIAN, Role.CLINICIAN, v[2])
					.andExpect(status().isUnprocessableContent())
					.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
		}
		assertThat(queries.datasetsOpened()).as("no template ran").isEqualTo(opened);
		assertThat(ANCHORS.calls).isEmpty();
	}

	@Test
	@DisplayName("TC-QRY-002 Q06 an invalid grant is DENIED with no projection; Q08 an authorised empty run is NO_MATCH")
	void deniedAndEmptyAreDistinct() throws Exception {
		long opened = queries.datasetsOpened();
		query("T1", CLINICIAN, OpaqueIds.newRequestId(), PATIENT, FIXTURE_END).andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED")).andExpect(jsonPath("$.rows").doesNotExist());
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		query("T1", OTHER_CLINICIAN, grantId, PATIENT, FIXTURE_END).andExpect(status().isForbidden());
		assertThat(queries.datasetsOpened()).as("a denial decrypts nothing").isEqualTo(opened);

		importAndRegister(PATIENT_P03, "P03", UnaryOperator.identity());
		Bytes32 p03 = grant(PATIENT_P03, CLINICIAN, Purpose.TREATMENT, LATER, all("P03"));
		String body = query("T1", CLINICIAN, p03, PATIENT_P03, FIXTURE_END).andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("NO_MATCH")).andExpect(jsonPath("$.rows.length()").value(0))
				.andReturn().getResponse().getContentAsString();
		String releaseId = JsonPath.read(body, "$.releaseId");
		assertThat(ANCHORS.releases).as("K4: an empty result is anchored as well")
				.containsKey(Bytes32.fromHex(releaseId));
	}

	@Test
	@DisplayName("TC-QRY-002 Q07 storage unavailable for a valid grant: UNAVAILABLE, no projection, nothing anchored")
	void storageUnavailable() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		KuboFaults.unavailable(NODE_A, NODE_B);
		query("T2", CLINICIAN, grantId, PATIENT, null).andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.code").value("UNAVAILABLE")).andExpect(jsonPath("$.rows").doesNotExist());
		assertThat(ANCHORS.calls).isEmpty();
		assertThat(receiptRows()).isZero();
	}

	@Test
	@DisplayName("queries are for clinicians only, and only with a session")
	void roles() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		String body = "{\"grantId\":\"" + grantId.toHex() + "\",\"patient\":\"" + PATIENT.value() + "\"}";
		call(post("/api/queries/T2"), null, null, body).andExpect(status().isUnauthorized());
		call(post("/api/queries/T2"), PATIENT, Role.PATIENT, body).andExpect(status().isForbidden());
		call(post("/api/queries/T2"), RESEARCHER, Role.RESEARCHER, body).andExpect(status().isForbidden());
		assertThat(ANCHORS.calls).isEmpty();
	}

	// --- final check, receipt and transmission order -------------------------------------------------

	@Test
	@DisplayName("TC-AUD-001 the stages run in order and the receipt is anchored before the first body byte")
	void anchoredBeforeFirstByte() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		List<Stage> stages = new ArrayList<>();
		pipeline.setStageListener(stages::add);

		String body = query("T1", CLINICIAN, grantId, PATIENT, FIXTURE_END).andExpect(status().isOk()).andReturn()
				.getResponse().getContentAsString();
		String releaseId = JsonPath.read(body, "$.releaseId");

		assertThat(stages).containsExactly(Stage.REQUESTED, Stage.CHECKED, Stage.PREPARED, Stage.RECHECKED,
				Stage.RECEIPT_CONFIRMED, Stage.RESPONSE_ATTEMPTED);
		assertThat(TRANSMITTER.anchoredAtFirstByte).containsExactly(List.of(releaseId));

		byte[] stored = jdbc.sql("SELECT encrypted_receipt FROM release_receipt WHERE release_id = :id")
				.param("id", Bytes32.fromHex(releaseId).toBytes()).query(byte[].class).single();
		Bytes32 commitment = Digests.sha256(stored);
		assertThat(JsonPath.<String>read(body, "$.receipt.receiptCommitment")).isEqualTo(commitment.toHex());
		assertThat(ANCHORS.releases.get(Bytes32.fromHex(releaseId)).receiptCommitment()).isEqualTo(commitment);
		assertThat(ANCHORS.releases.get(Bytes32.fromHex(releaseId)).grantee()).isEqualTo(CLINICIAN);
		assertThat(new String(stored, java.nio.charset.StandardCharsets.ISO_8859_1)).as("the receipt is stored sealed")
				.doesNotContain("versionIds", "careconsent-receipt");
		assertThat(anchorState(releaseId)).isEqualTo("ANCHORED");
		assertThat(Base64.getEncoder().encodeToString(stored)).isNotBlank();
	}

	@Test
	@DisplayName("revoke before the final check: the prepared answer is discarded, nothing anchored or sent")
	void revokedBeforeFinalCheck() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		List<Stage> stages = new ArrayList<>();
		pipeline.setStageListener(stages::add);
		pipeline.setBeforeRecheck(() -> CHAIN.revoke(grantId));
		long opened = queries.datasetsOpened();
		long closed = queries.datasetsClosed();

		query("T1", CLINICIAN, grantId, PATIENT, FIXTURE_END).andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED")).andExpect(jsonPath("$.rows").doesNotExist());

		assertThat(stages).containsExactly(Stage.REQUESTED, Stage.CHECKED, Stage.PREPARED);
		assertThat(ANCHORS.calls).isEmpty();
		assertThat(TRANSMITTER.anchoredAtFirstByte).isEmpty();
		assertThat(receiptRows()).isZero();
		assertThat(queries.datasetsOpened() - opened).isEqualTo(1);
		assertThat(queries.datasetsClosed() - closed).as("TC-QRY-003 closed on the failure path too").isEqualTo(1);
	}

	@Test
	@DisplayName("a grant that expires exactly at the final check's block is refused there (T−1 passes, T does not)")
	void expiresBetweenChecks() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, NOW + 1, all("P01"));
		pipeline.setBeforeRecheck(() -> CHAIN.time.set(NOW + 1));
		query("T2", CLINICIAN, grantId, PATIENT, null).andExpect(status().isForbidden());
		assertThat(ANCHORS.calls).isEmpty();
	}

	// --- TC-ERR-001 ------------------------------------------------------------------------------------

	@Test
	@DisplayName("TC-ERR-001 F01 no retrievable object and F02 no Kubo read: UNAVAILABLE before any transmission")
	void f01f02() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		KuboFaults.forgetAll(NODE_A, NODE_B);
		query("T2", CLINICIAN, grantId, PATIENT, null).andExpect(status().isServiceUnavailable());
		assertThat(TRANSMITTER.anchoredAtFirstByte).isEmpty();
		assertThat(ANCHORS.calls).isEmpty();
	}

	@Test
	@DisplayName("TC-ERR-001 F04 bytes whose digest differs from the registry: INTEGRITY_FAILURE, nothing decrypted or sent")
	void f04() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		long opened = queries.datasetsOpened();
		KuboFaults.corruptReads(NODE_A, NODE_B);
		query("T2", CLINICIAN, grantId, PATIENT, null).andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("INTEGRITY_FAILURE")).andExpect(jsonPath("$.rows").doesNotExist());
		assertThat(queries.datasetsOpened()).isEqualTo(opened);
		assertThat(ANCHORS.calls).isEmpty();
	}

	@Test
	@DisplayName("TC-ERR-001 F06 the chain state cannot be read: UNAVAILABLE, no stale authorisation")
	void f06() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		CHAIN.down = true;
		query("T2", CLINICIAN, grantId, PATIENT, null).andExpect(status().isServiceUnavailable());
		assertThat(ANCHORS.calls).isEmpty();
	}

	@Test
	@DisplayName("TC-ERR-001 F07 the anchoring transaction is rejected: DENIED, receipt kept as rejected, nothing sent")
	void f07() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		ANCHORS.recordMode.set(Mode.REVERT);
		query("T1", CLINICIAN, grantId, PATIENT, FIXTURE_END).andExpect(status().isForbidden())
				.andExpect(jsonPath("$.rows").doesNotExist());
		assertThat(TRANSMITTER.anchoredAtFirstByte).isEmpty();
		assertThat(jdbc.sql("SELECT anchor_state FROM release_receipt").query(String.class).single()).isEqualTo("REJECTED");

		ANCHORS.revertError = "UnauthorizedGateway";
		query("T1", CLINICIAN, grantId, PATIENT, FIXTURE_END).andExpect(status().isServiceUnavailable());
	}

	@Test
	@DisplayName("TC-ERR-001 F08 the commitment stays unconfirmed at the timeout: UNAVAILABLE, nothing sent")
	void f08() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		ANCHORS.recordMode.set(Mode.TIMEOUT);
		query("T1", CLINICIAN, grantId, PATIENT, FIXTURE_END).andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.rows").doesNotExist());
		assertThat(TRANSMITTER.anchoredAtFirstByte).isEmpty();
		assertThat(jdbc.sql("SELECT anchor_state FROM release_receipt").query(String.class).single())
				.isEqualTo("UNCONFIRMED");
	}

	@Test
	@DisplayName("the contract's own grant check wins: a grant revoked after the final check fails at recordRelease")
	void contractRechecksAtomically() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		pipeline.setStageListener(stage -> {
			if (stage == Stage.RECHECKED) {
				CHAIN.revoke(grantId);
			}
		});
		query("T2", CLINICIAN, grantId, PATIENT, null).andExpect(status().isForbidden());
		assertThat(TRANSMITTER.anchoredAtFirstByte).isEmpty();
		assertThat(ANCHORS.releases).isEmpty();
	}

	// --- TC-QRY-003 concurrent patient isolation and dataset cleanup ---------------------------------

	@AfterEach
	void resetQuerySeam() {
		QueryServiceTestAccess.setAfterLoad(queries, null);
	}

	@Test
	@DisplayName("TC-QRY-003 concurrent queries for P01 and P02 overlap in Jena, stay isolated, and close every dataset")
	void concurrentPatientQueriesStayIsolatedAndCloseDatasets() throws Exception {
		importAndRegister(PATIENT_P02, "P02", UnaryOperator.identity());
		importAndRegister(PATIENT_P03, "P03", UnaryOperator.identity());

		List<Bytes32> p01Scope = ids("P01/ms01", "P01/ms04", "P01/ms05"); // QF02 -> expects P01/ms05, P01/ms04
		List<Bytes32> p02Scope = all("P02"); // P02 antibiotic use -> P02/ms01
		Bytes32 grantP01 = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, p01Scope);
		Bytes32 grantP02 = grant(PATIENT_P02, OTHER_CLINICIAN, Purpose.TREATMENT, LATER, p02Scope);
		Bytes32 grantP03 = grant(PATIENT_P03, CLINICIAN, Purpose.TREATMENT, LATER, all("P03"));

		long openedBefore = queries.datasetsOpened();
		long closedBefore = queries.datasetsClosed();

		// Phase 1: Both requests enter Jena simultaneously (barrier proves genuine concurrency).
		CyclicBarrier bothLoaded = new CyclicBarrier(2);
		AtomicInteger inFlight = new AtomicInteger();
		AtomicInteger maxConcurrent = new AtomicInteger();
		QueryServiceTestAccess.setAfterLoad(queries, ds -> {
			int current = inFlight.incrementAndGet();
			maxConcurrent.accumulateAndGet(current, Math::max);
			try {
				bothLoaded.await(10, TimeUnit.SECONDS);
			}
			catch (Exception ex) {
				throw new IllegalStateException("concurrent barrier failed", ex);
			}
			finally {
				inFlight.decrementAndGet();
			}
		});

		ExecutorService pool = Executors.newFixedThreadPool(2);
		try {
			Future<String> p01Future = pool.submit(() -> query("T1", CLINICIAN, grantP01, PATIENT, FIXTURE_END)
					.andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
			Future<String> p02Future = pool.submit(() -> query("T1", OTHER_CLINICIAN, grantP02, PATIENT_P02, FIXTURE_END)
					.andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

			String p01Body = p01Future.get(15, TimeUnit.SECONDS);
			String p02Body = p02Future.get(15, TimeUnit.SECONDS);

			assertThat(maxConcurrent.get()).as("both temporary Jena datasets existed simultaneously").isEqualTo(2);
			assertThat(rowLabels(p01Body)).containsExactly("P01/ms05", "P01/ms04");
			assertThat(rowLabels(p02Body)).containsExactly("P02/ms01");
			assertThat(JsonPath.<List<String>>read(p01Body, "$.columns"))
					.containsExactly("version", "code", "label", "status", "periodStart", "periodEnd", "recordedAt");
			assertThat(JsonPath.<List<Map<String, String>>>read(p01Body, "$.rows"))
					.allSatisfy(row -> assertThat(row.keySet()).isSubsetOf(
							List.of("version", "code", "label", "status", "periodStart", "periodEnd", "recordedAt")));
			assertThat(p01Body).doesNotContain("P02", versions.get("P02/ms01").toHex(), "fhirResource", "rdfTurtle");
			assertThat(p02Body).doesNotContain("P01", versions.get("P01/ms04").toHex(), versions.get("P01/ms05").toHex(),
					"fhirResource", "rdfTurtle");
			assertThat(queries.datasetsOpened() - openedBefore).isEqualTo(2);
			assertThat(queries.datasetsClosed() - closedBefore).isEqualTo(2);

			// Phase 2: Concurrent pair where P01 fails after dataset creation while P02 completes cleanly.
			CyclicBarrier faultBarrier = new CyclicBarrier(2);
			AtomicInteger faultConcurrent = new AtomicInteger();
			AtomicInteger maxFaultConcurrent = new AtomicInteger();
			String p01Iri = FhirRdfMapper.patientIri("P01");
			long receiptsBeforeFault = receiptRows();

			QueryServiceTestAccess.setAfterLoad(queries, ds -> {
				int current = faultConcurrent.incrementAndGet();
				maxFaultConcurrent.accumulateAndGet(current, Math::max);
				try {
					faultBarrier.await(10, TimeUnit.SECONDS);
					boolean isP01 = ds.getDefaultModel().containsResource(ds.getDefaultModel().createResource(p01Iri));
					if (isP01) {
						throw new KeyServiceException("controlled failure after dataset creation for P01");
					}
				}
				catch (KeyServiceException ex) {
					throw ex;
				}
				catch (Exception ex) {
					throw new IllegalStateException("concurrent fault barrier failed", ex);
				}
				finally {
					faultConcurrent.decrementAndGet();
				}
			});

			Future<String> failingP01 = pool.submit(() -> query("T1", CLINICIAN, grantP01, PATIENT, FIXTURE_END)
					.andExpect(status().isServiceUnavailable())
					.andExpect(jsonPath("$.code").value("UNAVAILABLE"))
					.andExpect(jsonPath("$.rows").doesNotExist())
					.andReturn().getResponse().getContentAsString());
			Future<String> survivingP02 = pool.submit(() -> query("T1", OTHER_CLINICIAN, grantP02, PATIENT_P02, FIXTURE_END)
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.code").value("OK"))
					.andReturn().getResponse().getContentAsString());

			String failedBody = failingP01.get(15, TimeUnit.SECONDS);
			String survivedBody = survivingP02.get(15, TimeUnit.SECONDS);

			assertThat(maxFaultConcurrent.get()).as("both requests overlapped before controlled failure").isEqualTo(2);
			assertThat(failedBody).doesNotContain("P01", "P02", versions.get("P01/ms04").toHex(), "Nitrofurantoin", "Ciprofloxacin");
			assertThat(rowLabels(survivedBody)).containsExactly("P02/ms01");
			assertThat(survivedBody).doesNotContain("P01", versions.get("P01/ms04").toHex(), versions.get("P01/ms05").toHex());
			assertThat(receiptRows() - receiptsBeforeFault).as("only surviving P02 anchored a receipt").isEqualTo(1);
		}
		finally {
			QueryServiceTestAccess.setAfterLoad(queries, null);
			pool.shutdownNow();
		}

		// Phase 3: Fresh query for P03 sees zero residual data from P01 or P02.
		String p03Body = query("T1", CLINICIAN, grantP03, PATIENT_P03, FIXTURE_END)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("NO_MATCH"))
				.andExpect(jsonPath("$.rows.length()").value(0))
				.andReturn().getResponse().getContentAsString();
		assertThat(p03Body).doesNotContain("P01", "P02", versions.get("P01/ms04").toHex(), versions.get("P02/ms01").toHex());

		long openedDelta = queries.datasetsOpened() - openedBefore;
		long closedDelta = queries.datasetsClosed() - closedBefore;
		assertThat(openedDelta).isEqualTo(5);
		assertThat(closedDelta).isEqualTo(5);
		assertThat(queries.datasetsOpened() - queries.datasetsClosed()).as("zero leaked datasets").isZero();
	}
}
