package com.careconsent.gateway.release;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.keys.KeyServiceException;
import com.careconsent.gateway.manifest.StorageManifestRepository;
import com.careconsent.gateway.storage.EncryptedObjectStore;

/**
 * TC-STO-003 and TC-ERR-001 F03 (S2-DoD2): restrict manifest and key-service access across roles and
 * fail closed when key unwrap fails, without disclosing clinical plaintext, keys, or CIDs.
 */
class StorageAccessBoundaryTest extends ReleaseTestSupport {

	static final long LATER = NOW + 30 * 86_400L;

	@MockitoSpyBean
	KeyService keys;

	@MockitoSpyBean
	AesGcmCipher cipher;

	@MockitoSpyBean
	EncryptedObjectStore objects;

	@MockitoSpyBean
	StorageManifestRepository manifest;

	@AfterEach
	void resetSpies() {
		reset(keys, cipher, objects, manifest);
	}

	@Test
	@DisplayName("TC-STO-003 step 1: authorised query verifies manifest/object/anchor before key unwrap and decrypt")
	void authorisedReadVerifiesBeforeUnwrapAndDecrypt() throws Exception {
		Bytes32 c01 = versions.get("P01/c01");
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, List.of(c01));
		clearInvocations(manifest, objects, keys, cipher);

		String body = query("T2", CLINICIAN, grantId, PATIENT, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("OK"))
				.andReturn().getResponse().getContentAsString();

		assertNoSensitiveStorageMaterial(body);
		assertThat(body).doesNotContain("fhirResource", "rdfTurtle");

		InOrder order = inOrder(manifest, objects, keys, cipher);
		order.verify(manifest).findByVersionId(c01);
		order.verify(keys).openField(eq("cid"), eq(c01), any());
		order.verify(objects).get(any());
		order.verify(keys).unwrap(eq(c01), any());
		order.verify(cipher).decryptEnvelope(any(), eq(c01), any());
	}

	@Test
	@DisplayName("TC-STO-003 step 2: unauthorised callers using the same opaque versionId never reach manifest or key unwrap")
	void unauthorisedCallersCannotReachManifestOrKeyService() throws Exception {
		Bytes32 c01 = versions.get("P01/c01");
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, List.of(c01));
		clearInvocations(manifest, objects, keys, cipher);
		ANCHORS.reset();

		// Alternate clinician trying the same grant / version
		String altClinician = query("T2", OTHER_CLINICIAN, grantId, PATIENT, null)
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"))
				.andExpect(jsonPath("$.rows").doesNotExist())
				.andReturn().getResponse().getContentAsString();
		assertNoSensitiveStorageMaterial(altClinician);

		// Researcher, patient, and unauthenticated callers trying the query path
		String queryBody = "{\"grantId\":\"" + grantId.toHex() + "\",\"patient\":\"" + PATIENT.value() + "\"}";
		call(post("/api/queries/T2"), RESEARCHER, Role.RESEARCHER, queryBody).andExpect(status().isForbidden());
		call(post("/api/queries/T2"), PATIENT, Role.PATIENT, queryBody).andExpect(status().isForbidden());
		call(post("/api/queries/T2"), null, null, queryBody).andExpect(status().isUnauthorized());

		// Alternate patient probing the same opaque versionId on the records/manifest boundary
		String otherPatientReg = call(get("/api/records/versions/" + c01.toHex() + "/registration"),
				PATIENT_P02, Role.PATIENT, null)
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"))
				.andReturn().getResponse().getContentAsString();
		String unknownReg = call(get("/api/records/versions/0x" + "de".repeat(32) + "/registration"),
				PATIENT_P02, Role.PATIENT, null)
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"))
				.andReturn().getResponse().getContentAsString();
		assertThat(otherPatientReg).isEqualTo(unknownReg);
		assertNoSensitiveStorageMaterial(otherPatientReg);

		String otherPatientList = call(get("/api/records"), PATIENT_P02, Role.PATIENT, null)
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		assertThat(otherPatientList).isEqualTo("[]");

		// Non-patient roles and unauthenticated callers on record endpoints
		call(get("/api/records/versions/" + c01.toHex() + "/registration"), CLINICIAN, Role.CLINICIAN, null)
				.andExpect(status().isForbidden());
		call(get("/api/records/versions/" + c01.toHex() + "/registration"), RESEARCHER, Role.RESEARCHER, null)
				.andExpect(status().isForbidden());
		call(get("/api/records/versions/" + c01.toHex() + "/registration"), null, null, null)
				.andExpect(status().isUnauthorized());
		call(get("/api/records"), CLINICIAN, Role.CLINICIAN, null).andExpect(status().isForbidden());
		call(get("/api/records"), RESEARCHER, Role.RESEARCHER, null).andExpect(status().isForbidden());

		verify(keys, never()).openField(any(), any(), any());
		verify(keys, never()).unwrap(any(), any());
		verify(objects, never()).get(any());
		verify(cipher, never()).decryptEnvelope(any(), any(), any());
		assertThat(ANCHORS.calls).isEmpty();
		assertThat(receiptRows()).isZero();
	}

	@Test
	@DisplayName("TC-STO-003 step 3 & TC-ERR-001 F03: key unwrap unavailable fails closed (503 UNAVAILABLE, distinct from NO_MATCH)")
	void keyUnwrapUnavailableFailsClosedAndRecovers() throws Exception {
		Bytes32 c01 = versions.get("P01/c01");
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, List.of(c01));

		// Baseline control succeeds
		query("T2", CLINICIAN, grantId, PATIENT, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("OK"));

		long receiptsBefore = receiptRows();
		long openedBefore = queries.datasetsOpened();
		ANCHORS.reset();
		clearInvocations(cipher);

		// Inject F03 at the key-service unwrap boundary (after digest & anchor checks pass)
		doThrow(new KeyServiceException("key service unavailable")).when(keys).unwrap(eq(c01), any());

		String faultBody = query("T2", CLINICIAN, grantId, PATIENT, null)
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.code").value("UNAVAILABLE"))
				.andExpect(jsonPath("$.rows").doesNotExist())
				.andReturn().getResponse().getContentAsString();

		assertNoSensitiveStorageMaterial(faultBody);
		assertThat(faultBody).doesNotContain("NO_MATCH");
		verify(cipher, never()).decryptEnvelope(any(), any(), any());
		assertThat(queries.datasetsOpened()).isEqualTo(openedBefore);
		assertThat(ANCHORS.calls).isEmpty();
		assertThat(receiptRows()).isEqualTo(receiptsBefore);

		// Restore key service and verify authorised control succeeds again
		reset(keys);
		query("T2", CLINICIAN, grantId, PATIENT, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("OK"));
	}

	@Test
	@DisplayName("TC-STO-003 F03 integrity variant: failed wrapped-key authentication returns 409 INTEGRITY_FAILURE without decrypt")
	void wrappedKeyIntegrityFailureBlocksDecryptAndRelease() throws Exception {
		Bytes32 c01 = versions.get("P01/c01");
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, List.of(c01));
		ANCHORS.reset();
		clearInvocations(cipher);

		doThrow(new IntegrityException("wrapped key authentication failed")).when(keys).unwrap(eq(c01), any());

		String body = query("T2", CLINICIAN, grantId, PATIENT, null)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("INTEGRITY_FAILURE"))
				.andExpect(jsonPath("$.rows").doesNotExist())
				.andReturn().getResponse().getContentAsString();

		assertNoSensitiveStorageMaterial(body);
		verify(cipher, never()).decryptEnvelope(any(), any(), any());
		assertThat(ANCHORS.calls).isEmpty();
		assertThat(receiptRows()).isZero();
	}

	@Test
	@DisplayName("TC-STO-003 F03 across patient readback and research export: key unwrap failure returns 503 with zero decrypt or settlement")
	void keyUnwrapUnavailableAcrossPatientRecordsAndResearchExport() throws Exception {
		Bytes32 ms04 = versions.get("P01/ms04");
		List<Bytes32> scope = List.of(ms04);
		Bytes32 requestId = fundResearch(scope, List.of("effectivePeriod", "medicationCodeableConcept", "status"), LATER);
		Bytes32 grantId = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, LATER, scope);

		ANCHORS.reset();
		clearInvocations(cipher);
		doThrow(new KeyServiceException("key service unavailable")).when(keys).unwrap(any(), any());

		String recordsBody = call(get("/api/records"), PATIENT, Role.PATIENT, null)
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.code").value("UNAVAILABLE"))
				.andReturn().getResponse().getContentAsString();
		assertNoSensitiveStorageMaterial(recordsBody);
		assertThat(recordsBody).doesNotContain("Ciprofloxacin", "Nitrofurantoin");

		String exportBody = call(post("/api/research/exports"), RESEARCHER, Role.RESEARCHER,
				"{\"requestId\":\"" + requestId.toHex() + "\",\"grantId\":\"" + grantId.toHex() + "\"}")
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.code").value("UNAVAILABLE"))
				.andExpect(jsonPath("$.records").doesNotExist())
				.andReturn().getResponse().getContentAsString();
		assertNoSensitiveStorageMaterial(exportBody);
		verify(cipher, never()).decryptEnvelope(any(), any(), any());
		assertThat(ANCHORS.calls).isEmpty();
		assertThat(receiptRows()).isZero();
		assertThat(CHAIN.requests.get(requestId).status()).isEqualTo(RequestStatus.FUNDED);

		reset(keys);
		call(post("/api/research/exports"), RESEARCHER, Role.RESEARCHER,
				"{\"requestId\":\"" + requestId.toHex() + "\",\"grantId\":\"" + grantId.toHex() + "\"}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("OK"));
	}

	private static void assertNoSensitiveStorageMaterial(String body) {
		assertThat(body)
				.doesNotContainPattern("\\bQm[1-9A-HJ-NP-Za-km-z]{44}\\b")
				.doesNotContainPattern("\\bbaf[a-z2-7]{50,}\\b")
				.doesNotContain("wrappedKey", "wrapped_key", "cidEncrypted", "cid_encrypted", "CCK1", "CCE1");
	}
}
