package com.careconsent.gateway.release;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import com.careconsent.gateway.access.ConsentDecision;
import com.careconsent.gateway.access.ConsentGuard;
import com.careconsent.gateway.access.DenyReason;
import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.RequestStatus;
import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.EnvelopeCodec;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.keys.WrappedKey;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.manifest.StorageManifestRepository;
import com.careconsent.gateway.storage.Cid;
import com.careconsent.gateway.storage.EncryptedObjectStore;
import com.careconsent.gateway.storage.StoragePipeline;
import com.careconsent.gateway.storage.StorageTestAccess;
import com.jayway.jsonpath.JsonPath;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * TC-VER-001 and S11-DoD1..DoD4: end-to-end verification that a corrected version of {@code P01/ms04}
 * gets a fresh versionId, DEK, nonce, CID, and digest; leaves V1's ciphertext, manifest, and chain
 * registration untouched; is denied under the older V1 grant (both at {@link ConsentGuard} and over HTTP);
 * is released only under a new explicit grant covering V2; and leaks no planted V1/V2 markers or key
 * material across storage, database, API responses, or logs.
 */
@ExtendWith(OutputCaptureExtension.class)
class CorrectionVersioningEvidenceTest extends ReleaseTestSupport {

	static final long LATER = NOW + 30 * 86_400L;

	static final String FIXTURE_END = "2026-12-01T00:00:00Z";

	static final String ORIGINAL_END = "2026-03-09T23:59:59Z";

	static final String CORRECTED_END = "2026-03-10T23:59:59Z";

	static final String V1_MARKER = "SYNTHETIC-S11-V1-MARKER-9412";

	static final String V2_MARKER = "SYNTHETIC-S11-V2-MARKER-8827";

	@Autowired
	ConsentGuard guard;

	@Autowired
	StorageManifestRepository manifest;

	@Autowired
	StoragePipeline storage;

	@Autowired
	EncryptedObjectStore objects;

	@MockitoSpyBean
	KeyService keys;

	@MockitoSpyBean
	AesGcmCipher cipher;

	@AfterEach
	void resetSpies() {
		reset(keys, cipher);
	}

	@Test
	@DisplayName("TC-VER-001: correcting P01/ms04 yields fresh DEK/nonce/CID/digest and leaves V1 untouched")
	void correctionCreatesFreshVersionAndLeavesPredecessorIntact() throws Exception {
		Bytes32 v1 = versions.get("P01/ms04");
		StorageManifestEntry v1Before = manifest.findByVersionId(v1).orElseThrow();
		AnchoredVersion v1ChainBefore = REGISTERED.get(v1);
		String v1Cid = openCid(v1, v1Before);
		byte[] v1Envelope = objects.get(Cid.of(v1Cid)).clone();
		byte[] v1Nonce = EnvelopeCodec.decode(v1Envelope).nonce();
		Bytes32 v1DekFingerprint = dekFingerprint(v1, v1Before);

		String correctionBody = call(post("/api/records/versions/" + v1.toHex() + "/corrections"),
				PATIENT, Role.PATIENT, correctionBundleMs04(CORRECTED_END, null))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.replacesVersionId").value(v1.toHex()))
				.andExpect(jsonPath("$.resourceType").value("MedicationStatement"))
				.andReturn().getResponse().getContentAsString();
		Bytes32 v2 = Bytes32.fromHex(JsonPath.read(correctionBody, "$.versionId"));
		Bytes32 v2Digest = Bytes32.fromHex(JsonPath.read(correctionBody, "$.ciphertextDigest"));

		// Pending V2 exposes no corrected clinical fields before on-chain registration
		String pendingList = call(get("/api/records"), PATIENT, Role.PATIENT, null)
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		assertThat(JsonPath.<List<String>>read(pendingList,
				"$[*].versions[?(@.versionId == '" + v2.toHex() + "')].registration")).containsExactly("pending");
		assertThat(JsonPath.<List<String>>read(pendingList,
				"$[*].versions[?(@.versionId == '" + v2.toHex() + "')].summary")).containsExactly("");
		assertThat(pendingList).doesNotContain(CORRECTED_END);

		// Patient registers V2 on chain
		REGISTERED.put(v2, new AnchoredVersion(v2, PATIENT, v2Digest, v1, NOW, false));

		StorageManifestEntry v2Entry = manifest.findByVersionId(v2).orElseThrow();
		String v2Cid = openCid(v2, v2Entry);
		byte[] v2Envelope = objects.get(Cid.of(v2Cid));
		byte[] v2Nonce = EnvelopeCodec.decode(v2Envelope).nonce();
		Bytes32 v2DekFingerprint = dekFingerprint(v2, v2Entry);

		// Same-pair freshness checks (S11-DoD1 & S11-DoD3)
		assertThat(v2).isNotEqualTo(v1);
		assertThat(v2Entry.replacesVersionId()).isEqualTo(v1);
		assertThat(v2Digest).isNotEqualTo(v1Before.ciphertextDigest());
		assertThat(Digests.sha256(v2Envelope)).isEqualTo(v2Digest);
		assertThat(v2Cid).as("distinct CID").isNotEqualTo(v1Cid);
		assertThat(Arrays.equals(v1Envelope, v2Envelope)).as("distinct ciphertext envelope").isFalse();
		assertThat(Arrays.equals(v1Nonce, v2Nonce)).as("fresh 96-bit GCM nonce").isFalse();
		assertThat(v2DekFingerprint).as("fresh 256-bit DEK").isNotEqualTo(v1DekFingerprint);
		assertThat(v2Entry.wrappedKey()).isNotEqualTo(v1Before.wrappedKey());

		// Predecessor V1 is completely unchanged in manifest, storage, and on-chain registry
		assertThat(manifest.findByVersionId(v1)).contains(v1Before);
		assertThat(REGISTERED.get(v1)).isEqualTo(v1ChainBefore);
		assertThat(objects.get(Cid.of(v1Cid))).isEqualTo(v1Envelope);

		// Patient record view shows both versions grouped under V1's recordKey with distinct dates
		String registeredList = call(get("/api/records"), PATIENT, Role.PATIENT, null)
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		List<Map<String, Object>> grouped = JsonPath.read(registeredList,
				"$[?(@.recordKey == '" + v1.toHex() + "')].versions[*]");
		assertThat(grouped).hasSize(2);
		assertThat(JsonPath.<List<String>>read(registeredList,
				"$[*].versions[?(@.versionId == '" + v1.toHex() + "')].summary").get(0)).contains(ORIGINAL_END);
		assertThat(JsonPath.<List<String>>read(registeredList,
				"$[*].versions[?(@.versionId == '" + v2.toHex() + "')].summary").get(0)).contains(CORRECTED_END);
	}

	@Test
	@DisplayName("TC-VER-001: old V1 grant denies V2 at guard and HTTP boundaries; new explicit V2 grant allows V2")
	void oldGrantExcludesCorrectionAndNewGrantExplicitlyAuthorisesV2() throws Exception {
		Bytes32 v1 = versions.get("P01/ms04");
		AnchoredVersion v1ChainBefore = REGISTERED.get(v1);
		StorageManifestEntry v1ManifestBefore = manifest.findByVersionId(v1).orElseThrow();

		// 1. Confirm V1-only Treatment grant before the correction exists
		Bytes32 v1Grant = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, List.of(v1));

		// 2. Import and register corrected V2
		Bytes32 v2 = submitAndRegisterCorrection(v1, CORRECTED_END, null);

		// 3. Explicit V2-under-V1 guard membership denial (S11-DoD2) with zero key/decrypt activity
		clearInvocations(keys, cipher);
		ConsentDecision v2Alone = guard.check(v1Grant, CLINICIAN, Purpose.TREATMENT, PATIENT, List.of(v2));
		ConsentDecision v1AndV2 = guard.check(v1Grant, CLINICIAN, Purpose.TREATMENT, PATIENT, List.of(v1, v2));
		assertThat(v2Alone.allowed()).isFalse();
		assertThat(v2Alone.reason()).isEqualTo(DenyReason.VERSION_NOT_IN_SCOPE);
		assertThat(v1AndV2.allowed()).isFalse();
		assertThat(v1AndV2.reason()).isEqualTo(DenyReason.VERSION_NOT_IN_SCOPE);
		verify(keys, never()).unwrap(eq(v2), any());
		verify(cipher, never()).decryptEnvelope(any(), eq(v2), any());

		// 4. Whole-grant HTTP clinical query under old V1 grant returns ONLY V1 and never touches V2's key
		clearInvocations(keys, cipher);
		String v1QueryBody = query("T1", CLINICIAN, v1Grant, PATIENT, FIXTURE_END)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("OK"))
				.andExpect(jsonPath("$.rows.length()").value(1))
				.andExpect(jsonPath("$.rows[0].version").value(v1.toHex()))
				.andReturn().getResponse().getContentAsString();
		assertThat(JsonPath.<List<String>>read(v1QueryBody, "$.provenance.used")).containsExactly(v1.toHex());
		assertThat(v1QueryBody).contains(ORIGINAL_END).doesNotContain(v2.toHex(), CORRECTED_END);
		verify(keys, never()).unwrap(eq(v2), any());
		verify(cipher, never()).decryptEnvelope(any(), eq(v2), any());

		// 5. Research export funded for V2 cannot be authorised by an older V1-only grant
		Bytes32 v1ResearchGrant = grant(PATIENT, RESEARCHER, Purpose.RESEARCH, LATER, List.of(v1));
		Bytes32 v2ResearchReq = fundResearch(List.of(v2),
				List.of("effectivePeriod", "medicationCodeableConcept", "status"), LATER);
		clearInvocations(keys, cipher);
		call(post("/api/research/exports"), RESEARCHER, Role.RESEARCHER,
				"{\"requestId\":\"" + v2ResearchReq.toHex() + "\",\"grantId\":\"" + v1ResearchGrant.toHex() + "\"}")
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"))
				.andExpect(jsonPath("$.records").doesNotExist());
		verify(keys, never()).unwrap(eq(v2), any());
		verify(cipher, never()).decryptEnvelope(any(), eq(v2), any());
		assertThat(CHAIN.requests.get(v2ResearchReq).status()).isEqualTo(RequestStatus.FUNDED);

		// 6. New explicit Treatment grant covering V2 releases V2 with corrected date and its own anchored receipt
		Bytes32 v2Grant = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, List.of(v2));
		assertThat(guard.check(v2Grant, CLINICIAN, Purpose.TREATMENT, PATIENT, List.of(v2)).allowed()).isTrue();
		String v2QueryBody = query("T1", CLINICIAN, v2Grant, PATIENT, FIXTURE_END)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.code").value("OK"))
				.andExpect(jsonPath("$.rows.length()").value(1))
				.andExpect(jsonPath("$.rows[0].version").value(v2.toHex()))
				.andReturn().getResponse().getContentAsString();
		assertThat(JsonPath.<List<String>>read(v2QueryBody, "$.provenance.used")).containsExactly(v2.toHex());
		assertThat(v2QueryBody).contains(CORRECTED_END).doesNotContain(v1.toHex(), ORIGINAL_END);

		String v1ReleaseId = JsonPath.read(v1QueryBody, "$.releaseId");
		String v2ReleaseId = JsonPath.read(v2QueryBody, "$.releaseId");
		assertThat(v2ReleaseId).isNotEqualTo(v1ReleaseId);
		assertReceiptCommitmentMatchesStoredBytes(v1ReleaseId, v1QueryBody);
		assertReceiptCommitmentMatchesStoredBytes(v2ReleaseId, v2QueryBody);

		// 7. V1's chain anchor and manifest entry remain untouched after both releases
		assertThat(REGISTERED.get(v1)).isEqualTo(v1ChainBefore);
		assertThat(manifest.findByVersionId(v1)).contains(v1ManifestBefore);
	}

	@Test
	@DisplayName("TC-VER-001: only the owning patient may submit a correction")
	void onlyOwningPatientMaySubmitCorrection() throws Exception {
		Bytes32 v1 = versions.get("P01/ms04");
		long manifestBefore = manifest.count();
		String p02Correction = singleResourceBundle("P02", "MedicationStatement/ms01");
		String p01Correction = correctionBundleMs04(CORRECTED_END, null);

		call(post("/api/records/versions/" + v1.toHex() + "/corrections"), PATIENT_P02, Role.PATIENT, p02Correction)
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
		call(post("/api/records/versions/" + v1.toHex() + "/corrections"), CLINICIAN, Role.CLINICIAN, p01Correction)
				.andExpect(status().isForbidden());
		call(post("/api/records/versions/" + v1.toHex() + "/corrections"), RESEARCHER, Role.RESEARCHER, p01Correction)
				.andExpect(status().isForbidden());
		call(post("/api/records/versions/" + v1.toHex() + "/corrections"), null, null, p01Correction)
				.andExpect(status().isUnauthorized());

		assertThat(manifest.count()).isEqualTo(manifestBefore);
	}

	@Test
	@DisplayName("S11-DoD4: planted V1/V2 clinical markers, CIDs, DEKs, and nonces never leak across correction and releases")
	void samePairPlantedMarkersNeverLeak(CapturedOutput output) throws Exception {
		// Re-import P01 with a planted marker inside P01/ms04 (V1)
		jdbc.sql("DELETE FROM patient_binding").update();
		jdbc.sql("DELETE FROM storage_manifest").update();
		REGISTERED.clear();
		versions.clear();
		labels.clear();
		importAndRegister(PATIENT, "P01", b -> {
			for (JsonNode entry : b.get("entry")) {
				ObjectNode r = (ObjectNode) entry.get("resource");
				if ("ms04".equals(r.get("id").asString())) {
					plantMarker(r, V1_MARKER);
				}
			}
			return b;
		});
		Bytes32 v1 = versions.get("P01/ms04");
		Bytes32 v1Grant = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, List.of(v1));

		// Submit V2 with its own distinct marker, inspect pending records, then register V2
		String corrResponse = call(post("/api/records/versions/" + v1.toHex() + "/corrections"),
				PATIENT, Role.PATIENT, correctionBundleMs04(CORRECTED_END, V2_MARKER))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		Bytes32 v2 = Bytes32.fromHex(JsonPath.read(corrResponse, "$.versionId"));
		Bytes32 v2Digest = Bytes32.fromHex(JsonPath.read(corrResponse, "$.ciphertextDigest"));

		String pendingList = call(get("/api/records"), PATIENT, Role.PATIENT, null)
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		REGISTERED.put(v2, new AnchoredVersion(v2, PATIENT, v2Digest, v1, NOW, false));
		String registeredList = call(get("/api/records"), PATIENT, Role.PATIENT, null)
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();

		// Positive control: decrypted storage actually holds the planted markers in their respective versions
		String v1Plain = new String(storage.load(v1).plaintext(), StandardCharsets.UTF_8);
		String v2Plain = new String(storage.load(v2).plaintext(), StandardCharsets.UTF_8);
		assertThat(v1Plain).contains(V1_MARKER).doesNotContain(V2_MARKER);
		assertThat(v2Plain).contains(V2_MARKER).doesNotContain(V1_MARKER);

		// Exercise V1 query, denied V2-under-V1 guard check, and V2 query
		String v1Query = query("T1", CLINICIAN, v1Grant, PATIENT, FIXTURE_END)
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		assertThat(guard.check(v1Grant, CLINICIAN, Purpose.TREATMENT, PATIENT, List.of(v2)).allowed()).isFalse();
		Bytes32 v2Grant = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, List.of(v2));
		String v2Query = query("T1", CLINICIAN, v2Grant, PATIENT, FIXTURE_END)
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();

		// Collect secrets/markers for both versions (V1 & V2)
		StorageManifestEntry v1Entry = manifest.findByVersionId(v1).orElseThrow();
		StorageManifestEntry v2Entry = manifest.findByVersionId(v2).orElseThrow();
		String v1Cid = openCid(v1, v1Entry);
		String v2Cid = openCid(v2, v2Entry);
		byte[] v1Env = objects.get(Cid.of(v1Cid));
		byte[] v2Env = objects.get(Cid.of(v2Cid));
		List<String> secrets = secretForms(v1, v1Entry, v1Cid, v1Env, v2, v2Entry, v2Cid, v2Env);

		// 1. Stored encrypted envelopes hold neither marker
		assertContainsNone(new String(v1Env, StandardCharsets.ISO_8859_1), List.of(V1_MARKER, V2_MARKER));
		assertContainsNone(new String(v2Env, StandardCharsets.ISO_8859_1), List.of(V1_MARKER, V2_MARKER));

		// 2. API responses (correction, pending list, registered list, V1 query, V2 query) leak no markers or secrets
		for (String apiBody : List.of(corrResponse, pendingList, registeredList, v1Query, v2Query)) {
			assertContainsNone(apiBody, secrets);
		}
		assertThat(v1Query).doesNotContain(v2.toHex(), CORRECTED_END);

		// 3. Gateway database (encrypted receipts & scope manifests) leaks neither marker nor raw CID
		List<byte[]> receipts = jdbc.sql("SELECT encrypted_receipt FROM release_receipt").query(byte[].class).list();
		assertThat(receipts).hasSize(2);
		for (byte[] r : receipts) {
			assertContainsNone(new String(r, StandardCharsets.ISO_8859_1), List.of(V1_MARKER, V2_MARKER, v1Cid, v2Cid));
		}

		// 4. Console / Logback logs leak neither marker nor CID/DEK/nonce
		assertContainsNone(output.getAll(), secrets);
	}

	private Bytes32 submitAndRegisterCorrection(Bytes32 v1, String newEnd, String marker) throws Exception {
		String body = call(post("/api/records/versions/" + v1.toHex() + "/corrections"),
				PATIENT, Role.PATIENT, correctionBundleMs04(newEnd, marker))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		Bytes32 v2 = Bytes32.fromHex(JsonPath.read(body, "$.versionId"));
		Bytes32 v2Digest = Bytes32.fromHex(JsonPath.read(body, "$.ciphertextDigest"));
		REGISTERED.put(v2, new AnchoredVersion(v2, PATIENT, v2Digest, v1, NOW, false));
		return v2;
	}

	private String correctionBundleMs04(String newEnd, String marker) throws Exception {
		JsonNode full = bundle("P01");
		ObjectNode out = JSON.createObjectNode();
		out.put("resourceType", "Bundle");
		out.put("type", "collection");
		ArrayNode entries = out.putArray("entry");
		entries.add(full.get("entry").get(0).deepCopy());
		for (JsonNode entry : full.get("entry")) {
			JsonNode r = entry.get("resource");
			if ("MedicationStatement".equals(r.get("resourceType").asString()) && "ms04".equals(r.get("id").asString())) {
				ObjectNode copy = (ObjectNode) entry.deepCopy();
				ObjectNode res = (ObjectNode) copy.get("resource");
				((ObjectNode) res.get("effectivePeriod")).put("end", newEnd);
				if (marker != null) {
					plantMarker(res, marker);
				}
				entries.add(copy);
				break;
			}
		}
		return JSON.writeValueAsString(out);
	}

	private String singleResourceBundle(String patient, String sourceResource) throws Exception {
		JsonNode full = bundle(patient);
		ObjectNode out = JSON.createObjectNode();
		out.put("resourceType", "Bundle");
		out.put("type", "collection");
		ArrayNode entries = out.putArray("entry");
		entries.add(full.get("entry").get(0).deepCopy());
		for (JsonNode entry : full.get("entry")) {
			JsonNode r = entry.get("resource");
			if ((r.get("resourceType").asString() + "/" + r.get("id").asString()).equals(sourceResource)) {
				entries.add(entry.deepCopy());
				break;
			}
		}
		return JSON.writeValueAsString(out);
	}

	private static void plantMarker(ObjectNode res, String marker) {
		res.putArray("identifier").addObject().put("system", "urn:synthetic:s11").put("value", marker);
		((ObjectNode) res.get("subject")).put("display", marker);
		res.putArray("note").addObject().put("text", marker);
	}

	private String openCid(Bytes32 versionId, StorageManifestEntry entry) {
		return new String(keys.openField(StorageTestAccess.CID_FIELD, versionId, entry.cidEncrypted()),
				StandardCharsets.US_ASCII);
	}

	private Bytes32 dekFingerprint(Bytes32 versionId, StorageManifestEntry entry) {
		try (DataKey dek = keys.unwrap(versionId, WrappedKey.fromBytes(entry.wrappedKey()))) {
			byte[] raw = dek.copyMaterial();
			try {
				return Digests.sha256(raw);
			}
			finally {
				Arrays.fill(raw, (byte) 0);
			}
		}
	}

	private List<String> secretForms(Bytes32 v1, StorageManifestEntry e1, String cid1, byte[] env1,
			Bytes32 v2, StorageManifestEntry e2, String cid2, byte[] env2) {
		HexFormat hex = HexFormat.of();
		Base64.Encoder b64 = Base64.getEncoder();
		List<String> out = new java.util.ArrayList<>(List.of(V1_MARKER, V2_MARKER, cid1, cid2));
		for (byte[] nonce : List.of(EnvelopeCodec.decode(env1).nonce(), EnvelopeCodec.decode(env2).nonce())) {
			out.add(hex.formatHex(nonce));
			out.add(b64.encodeToString(nonce));
		}
		for (Map.Entry<Bytes32, StorageManifestEntry> pair : List.of(Map.entry(v1, e1), Map.entry(v2, e2))) {
			try (DataKey dek = keys.unwrap(pair.getKey(), WrappedKey.fromBytes(pair.getValue().wrappedKey()))) {
				byte[] raw = dek.copyMaterial();
				try {
					out.add(hex.formatHex(raw));
					out.add(b64.encodeToString(raw));
				}
				finally {
					Arrays.fill(raw, (byte) 0);
				}
			}
		}
		return out;
	}

	private void assertReceiptCommitmentMatchesStoredBytes(String releaseId, String queryBody) {
		byte[] stored = jdbc.sql("SELECT encrypted_receipt FROM release_receipt WHERE release_id = :id")
				.param("id", Bytes32.fromHex(releaseId).toBytes()).query(byte[].class).single();
		Bytes32 commitment = Digests.sha256(stored);
		assertThat(JsonPath.<String>read(queryBody, "$.receipt.receiptCommitment")).isEqualTo(commitment.toHex());
		assertThat(ANCHORS.releases.get(Bytes32.fromHex(releaseId)).receiptCommitment()).isEqualTo(commitment);
	}

	private static void assertContainsNone(String text, List<String> forbidden) {
		for (String item : forbidden) {
			assertThat(text).doesNotContain(item);
		}
	}
}
