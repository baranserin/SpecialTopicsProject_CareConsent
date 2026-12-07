package com.careconsent.gateway.release;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.careconsent.gateway.auth.Role;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.release.FakeReleaseAnchors.Mode;
import com.jayway.jsonpath.JsonPath;

/**
 * {@code GET /api/receipts} (S8, FR-21) in the representation agreed for K1: TC-AUD-002 H01–H08 and the
 * uncertain-anchor part of TC-ERR-002. The browser check is reproduced here exactly: SHA-256 over the
 * base64-decoded {@code encryptedReceipt} must equal the on-chain {@code receiptCommitment}.
 */
class ReceiptsEndpointTest extends ReleaseTestSupport {

	static final long LATER = NOW + 30 * 86_400L;

	String release(Bytes32 grantId) throws Exception {
		String body = query("T1", CLINICIAN, grantId, PATIENT, "2026-12-01T00:00:00Z").andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		return JsonPath.read(body, "$.releaseId");
	}

	String receipts(com.careconsent.gateway.ids.EvmAddress wallet) throws Exception {
		return call(get("/api/receipts"), wallet, Role.PATIENT, null).andExpect(status().isOk()).andReturn().getResponse()
				.getContentAsString();
	}

	@Test
	@DisplayName("H01 the owner's receipt verifies: SHA-256 of the exact bytes equals the anchored commitment")
	void h01_verified() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		String releaseId = release(grantId);

		String list = receipts(PATIENT);
		assertThat(JsonPath.<List<String>>read(list, "$[*].releaseId")).containsExactly(releaseId);
		byte[] bytes = Base64.getDecoder().decode(JsonPath.<String>read(list, "$[0].encryptedReceipt"));
		String commitment = JsonPath.read(list, "$[0].receiptCommitment");
		assertThat(Digests.sha256(bytes).toHex()).isEqualTo(commitment);
		assertThat(ANCHORS.releases.get(Bytes32.fromHex(releaseId)).receiptCommitment().toHex()).isEqualTo(commitment);

		assertThat(JsonPath.<String>read(list, "$[0].verification")).isEqualTo("verified");
		assertThat(JsonPath.<String>read(list, "$[0].deliveryStatus")).isEqualTo("released");
		assertThat(JsonPath.<String>read(list, "$[0].grantId")).isEqualTo(grantId.toHex());
		assertThat(JsonPath.<String>read(list, "$[0].grantee")).isEqualTo(CLINICIAN.value());
		assertThat(JsonPath.<String>read(list, "$[0].gateway")).isEqualTo(FakeReleaseAnchors.GATEWAY.value());
		assertThat(JsonPath.<Integer>read(list, "$[0].purpose")).isEqualTo(1);
		assertThat(JsonPath.<Number>read(list, "$[0].recordedAt").longValue()).isEqualTo(NOW);
		assertThat(JsonPath.<Number>read(list, "$[0].details.releasedAt").longValue()).isEqualTo(NOW);
		assertThat(JsonPath.<List<String>>read(list, "$[0].details.versionIds"))
				.containsExactlyInAnyOrderElementsOf(all("P01").stream().map(Bytes32::toHex).toList());
		assertThat(JsonPath.<String>read(list, "$[0].notice")).contains("does not prove");
		assertThat(list).as("no clinical value in the history").doesNotContain("J01", "rows", "label");
	}

	@Test
	@DisplayName("H02 one changed byte no longer hashes to the commitment; a stored receipt altered at rest shows mismatch")
	void h02_tampered() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		String releaseId = release(grantId);
		String list = receipts(PATIENT);
		byte[] bytes = Base64.getDecoder().decode(JsonPath.<String>read(list, "$[0].encryptedReceipt"));
		bytes[bytes.length / 2] ^= 0x01;
		assertThat(Digests.sha256(bytes).toHex()).isNotEqualTo(JsonPath.read(list, "$[0].receiptCommitment"));

		jdbc.sql("UPDATE release_receipt SET encrypted_receipt = :b WHERE release_id = :id").param("b", bytes)
				.param("id", Bytes32.fromHex(releaseId).toBytes()).update();
		String after = receipts(PATIENT);
		assertThat(JsonPath.<String>read(after, "$[0].verification")).isEqualTo("mismatch");
		assertThat(JsonPath.<Object>read(after, "$[0].details")).isNull();
	}

	@Test
	@DisplayName("H03 the private receipt is gone although the event exists: nothing is presented as verified")
	void h03_missingReceipt() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		release(grantId);
		jdbc.sql("DELETE FROM release_receipt").update();
		assertThat(JsonPath.<List<Object>>read(receipts(PATIENT), "$")).isEmpty();
		assertThat(ANCHORS.releases).hasSize(1);
	}

	@Test
	@DisplayName("H04 a private receipt without a confirmed event is listed as no-chain-event and not-sent")
	void h04_noEvent() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		ANCHORS.recordMode.set(Mode.TIMEOUT);
		query("T1", CLINICIAN, grantId, PATIENT, "2026-12-01T00:00:00Z").andExpect(status().isServiceUnavailable());
		ANCHORS.recordMode.set(Mode.NORMAL);

		String list = receipts(PATIENT);
		assertThat(JsonPath.<String>read(list, "$[0].verification")).isEqualTo("no-chain-event");
		assertThat(JsonPath.<String>read(list, "$[0].deliveryStatus")).isEqualTo("not-sent");
		assertThat(JsonPath.<Object>read(list, "$[0].recordedAt")).isNull();
	}

	@Test
	@DisplayName("H05 the chain cannot be read while checking history: unavailable, no verified claim")
	void h05_chainDown() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		release(grantId);
		release(grantId);
		ANCHORS.recordMode.set(Mode.DOWN);
		String list = receipts(PATIENT);
		assertThat(JsonPath.<List<String>>read(list, "$[*].verification")).containsExactly("unavailable", "unavailable");
	}

	@Test
	@DisplayName("H06 another patient sees none of it; researchers and clinicians cannot read patient history")
	void h06_isolation() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		release(grantId);
		assertThat(JsonPath.<List<Object>>read(receipts(PATIENT_P03), "$")).isEmpty();
		call(get("/api/receipts"), RESEARCHER, Role.RESEARCHER, null).andExpect(status().isForbidden());
		call(get("/api/receipts"), CLINICIAN, Role.CLINICIAN, null).andExpect(status().isForbidden());
		call(get("/api/receipts"), null, null, null).andExpect(status().isUnauthorized());
	}

	@Test
	@DisplayName("H07 transmission broken after it started: anchored and verified, but delivery-unconfirmed")
	void h07_interrupted() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		TRANSMITTER.breakAfterFirstBytes = true;
		query("T1", CLINICIAN, grantId, PATIENT, "2026-12-01T00:00:00Z");
		TRANSMITTER.breakAfterFirstBytes = false;

		String list = receipts(PATIENT);
		assertThat(JsonPath.<String>read(list, "$[0].verification")).isEqualTo("verified");
		assertThat(JsonPath.<String>read(list, "$[0].deliveryStatus")).isEqualTo("delivery-unconfirmed");
	}

	@Test
	@DisplayName("H08 the old mock digest (JSON.stringify of versionIds, releasedAt, outcome) never matches the anchored bytes")
	void h08_mockDigestIsNotTheContract() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		release(grantId);
		String list = receipts(PATIENT);
		List<String> versionIds = JsonPath.read(list, "$[0].details.versionIds");
		long releasedAt = JsonPath.<Number>read(list, "$[0].details.releasedAt").longValue();
		String canonical = "{\"versionIds\":[" + String.join(",", versionIds.stream().map(v -> "\"" + v + "\"").toList())
				+ "],\"releasedAt\":" + releasedAt + ",\"outcome\":\"released\"}";
		String mockDigest = Digests.sha256(canonical.getBytes(StandardCharsets.UTF_8)).toHex();
		assertThat(mockDigest).isNotEqualTo(JsonPath.read(list, "$[0].receiptCommitment"));
	}

	@Test
	@DisplayName("TC-ERR-002 uncertain anchor: nothing is sent; the history later finds the event; a retry rechecks consent")
	void uncertainAnchor() throws Exception {
		Bytes32 grantId = grant(PATIENT, CLINICIAN, Purpose.TREATMENT, LATER, all("P01"));
		ANCHORS.recordMode.set(Mode.TIMEOUT_AFTER_MINING);
		query("T1", CLINICIAN, grantId, PATIENT, "2026-12-01T00:00:00Z").andExpect(status().isServiceUnavailable());
		assertThat(TRANSMITTER.anchoredAtFirstByte).isEmpty();
		ANCHORS.recordMode.set(Mode.NORMAL);

		String list = receipts(PATIENT);
		String first = JsonPath.read(list, "$[0].releaseId");
		assertThat(JsonPath.<String>read(list, "$[0].verification")).isEqualTo("verified");
		assertThat(JsonPath.<String>read(list, "$[0].deliveryStatus")).isEqualTo("not-sent");
		assertThat(anchorState(first)).isEqualTo("ANCHORED");

		String retried = release(grantId);
		assertThat(retried).as("a retry is a new release after a fresh check").isNotEqualTo(first);

		CHAIN.revoke(grantId);
		query("T1", CLINICIAN, grantId, PATIENT, "2026-12-01T00:00:00Z").andExpect(status().isForbidden());
		assertThat(ANCHORS.releases).hasSize(2);
	}
}
