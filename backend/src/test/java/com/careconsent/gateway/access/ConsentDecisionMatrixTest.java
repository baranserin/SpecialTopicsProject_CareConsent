package com.careconsent.gateway.access;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ChainUnavailableException;
import com.careconsent.gateway.chain.Purpose;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.storage.PipelineFixture;

/**
 * TC-CON-002 (direct-access decision matrix and exact expiry) and the gateway-level part of TC-SEC-002
 * against {@link ConsentGuard}, with the real scope manifest, manifest database and key service and a
 * chain whose grants and block time the test controls.
 *
 * <p>Baseline (docs/test-cases.md): a confirmed Treatment grant by P01 to Clinician A for P01/ms04 and
 * P01/ms05 with expiry T. Test names carry the scenario id. Every denial is also checked to have made no
 * key unwrap: the guard decides before any key or content is touched.
 *
 * <p>C15a, C15b and C20 need the release path (final check right before transmission, receipt anchor);
 * they are covered with the release pipeline in phase 9. Here C15 and C20 are checked at the guard: the
 * initial check passes at T−1, and a check after confirmed revocation refuses. C22 and C23 are HTTP
 * cases in {@link AccessEndpointsTest}.
 */
class ConsentDecisionMatrixTest {

	static final EvmAddress P01 = PipelineFixture.PATIENT;

	static final EvmAddress P02 = EvmAddress.of("0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"); // Anvil #5

	static final EvmAddress CLINICIAN_A = EvmAddress.of("0x90F79bf6EB2c4f870365E785982E1f101E93b906"); // Anvil #3

	static final EvmAddress CLINICIAN_B = EvmAddress.of("0x976EA74026E726554dB657fA54763abd0C3a0aa9"); // Anvil #6

	static final EvmAddress RESEARCHER = EvmAddress.of("0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65"); // Anvil #4

	static final long THIRTY_DAYS = 30L * 24 * 3600;

	@TempDir
	Path dir;

	PipelineFixture f;

	KeyService keys;

	FakeConsentChain chain;

	ScopeManifest scopes;

	ConsentGuard guard;

	Bytes32 ms04;

	Bytes32 ms05;

	Bytes32 a01;

	Bytes32 p02ms01;

	Bytes32 grant;

	long expiresAt;

	@BeforeEach
	void baseline() throws Exception {
		f = new PipelineFixture(dir.resolve("dev.kek"));
		keys = spy(f.keys);
		chain = new FakeConsentChain(f.anchors);
		scopes = new ScopeManifest(f.jdbc, keys, f.manifest, f.anchors);
		guard = new ConsentGuard(chain, scopes, f.manifest);

		ms04 = store(P01, "P01/ms04");
		ms05 = store(P01, "P01/ms05");
		a01 = store(P01, "P01/a01");
		p02ms01 = store(P02, "P02/ms01");

		Scope scope = scopes.register(P01, List.of(ms04, ms05));
		grant = OpaqueIds.newRequestId();
		expiresAt = chain.time.get() + THIRTY_DAYS;
		chain.grant(grant, P01, CLINICIAN_A, Purpose.TREATMENT, scope.commitment(), expiresAt);
	}

	@AfterEach
	void tearDown() {
		f.close();
	}

	Bytes32 store(EvmAddress owner, String label) {
		return f.pipeline.store(owner, ("{\"fixture\":\"" + label + "\"}").getBytes(StandardCharsets.UTF_8),
				"MedicationStatement", "map-v1", null).versionId();
	}

	ConsentDecision check(EvmAddress caller, Purpose purpose, EvmAddress patient, Bytes32... versions) {
		return check(grant, caller, purpose, patient, versions);
	}

	ConsentDecision check(Bytes32 grantId, EvmAddress caller, Purpose purpose, EvmAddress patient, Bytes32... versions) {
		return guard.check(grantId, caller, purpose, patient, List.of(versions));
	}

	void assertDenied(ConsentDecision decision, DenyReason reason) {
		assertThat(decision.allowed()).as("allowed").isFalse();
		assertThat(decision.reason()).isEqualTo(reason);
		assertThat(decision.versionIds()).isEmpty();
		assertThat(decision.grant()).isNull();
		verify(keys, never()).unwrap(any(), any());
	}

	// --- TC-CON-002 ------------------------------------------------------------------------------

	@Test
	@DisplayName("C06 matching Treatment grant, both granted versions: permit exactly the scope")
	void c06_matchingGrantBothVersions() {
		ConsentDecision d = check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04, ms05);

		assertThat(d.allowed()).isTrue();
		assertThat(d.versionIds()).containsExactly(ms04, ms05);
		assertThat(d.scope().versionIds()).containsExactlyInAnyOrder(ms04, ms05);
		assertThat(d.grant().grantId()).isEqualTo(grant);
		verify(keys, never()).unwrap(any(), any());
	}

	@Test
	@DisplayName("C07 same grant, only P01/ms04: permit the subset after verifying the full commitment")
	void c07_subset() {
		ConsentDecision d = check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04);

		assertThat(d.allowed()).isTrue();
		assertThat(d.versionIds()).containsExactly(ms04);
		assertThat(ScopeCommitment.compute(P01, d.scope().versionIds())).isEqualTo(d.grant().scopeCommitment());
		assertThat(d.scope().versionIds()).hasSize(2);
	}

	@Test
	@DisplayName("C08 omitted or unknown grant id: deny for missing grant")
	void c08_missingGrant() {
		assertDenied(check(null, CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.GRANT_NOT_FOUND);
		assertDenied(check(Bytes32.ZERO, CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.GRANT_NOT_FOUND);
		assertDenied(check(OpaqueIds.newRequestId(), CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.GRANT_NOT_FOUND);
	}

	@Test
	@DisplayName("C09 Clinician B uses Clinician A's valid grant: deny recipient mismatch")
	void c09_wrongRecipient() {
		assertDenied(check(CLINICIAN_B, Purpose.TREATMENT, P01, ms04, ms05), DenyReason.RECIPIENT_MISMATCH);
	}

	@Test
	@DisplayName("C10 Clinician A asks for Research with a Treatment grant: deny cross-purpose use")
	void c10_crossPurpose() {
		assertDenied(check(CLINICIAN_A, Purpose.RESEARCH, P01, ms04), DenyReason.PURPOSE_MISMATCH);
	}

	@Test
	@DisplayName("C11 target patient changed to P02 with P01's grant and selection: deny patient mismatch")
	void c11_otherPatient() {
		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P02, ms04, ms05), DenyReason.PATIENT_MISMATCH);
	}

	@Test
	@DisplayName("C12 P01/ms04 replaced by unselected P01/a01: deny ungranted version")
	void c12_ungrantedVersion() {
		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, a01, ms05), DenyReason.VERSION_NOT_IN_SCOPE);
	}

	@Test
	@DisplayName("C13 the contract's permission check refuses the tuple: release nothing")
	void c13_contractRefuses() {
		chain.contractRefuses = true;

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.NOT_AUTHORIZED_ON_CHAIN);
	}

	@Test
	@DisplayName("C13 a mismatched commitment is refused by the contract rule itself")
	void c13_mismatchedCommitmentAtAdapter() {
		Bytes32 other = ScopeCommitment.compute(P01, List.of(ms04));

		assertThat(chain.reads().isAccessAuthorized(grant, CLINICIAN_A, Purpose.TREATMENT, other)).isFalse();
	}

	@Test
	@DisplayName("C14 one version swapped in the stored manifest, on-chain commitment kept: deny before membership")
	void c14_swappedManifest() {
		Bytes32 commitment = chain.grants.get(grant).scopeCommitment();
		byte[] swapped = f.keys.sealField(ScopeManifest.FIELD, commitment,
				ScopeManifest.encode(ScopeCommitment.sortedVersionIds(List.of(ms04, a01))));
		f.jdbc.sql("UPDATE scope_manifest SET version_ids_sealed = :s").param("s", swapped).update();

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.SCOPE_INTEGRITY);
		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, a01), DenyReason.SCOPE_INTEGRITY);
	}

	@Test
	@DisplayName("C15 initial consent at confirmed T-1 second passes")
	void c15_oneSecondBeforeExpiry() {
		chain.time.set(expiresAt - 1);

		ConsentDecision d = check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04, ms05);

		assertThat(d.allowed()).isTrue();
		assertThat(d.decidedAt().timestamp()).isEqualTo(expiresAt - 1);
	}

	@Test
	@DisplayName("C16 at confirmed time exactly T: deny at the expiry boundary")
	void c16_exactlyAtExpiry() {
		chain.time.set(expiresAt);

		ConsentDecision d = check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04);

		assertDenied(d, DenyReason.EXPIRED);
		assertThat(d.decidedAt().timestamp()).isEqualTo(expiresAt);
	}

	@Test
	@DisplayName("C17 at T+1 second: deny expired grant")
	void c17_afterExpiry() {
		chain.time.set(expiresAt + 1);

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.EXPIRED);
	}

	@Test
	@DisplayName("C18 new request after confirmed owner revocation: deny, status Revoked")
	void c18_afterRevocation() {
		chain.revoke(grant);

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms05), DenyReason.REVOKED);
	}

	@Test
	@DisplayName("C19 replay of the identical successful request after revocation: deny")
	void c19_replayAfterRevocation() {
		assertThat(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04, ms05).allowed()).isTrue();
		chain.revoke(grant);

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04, ms05), DenyReason.REVOKED);
	}

	@Test
	@DisplayName("C20 (guard part) a check after revocation confirms refuses although an earlier one passed")
	void c20_finalCheckAfterRevocation() {
		ConsentDecision initial = check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04);
		chain.revoke(grant);
		ConsentDecision fin = check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04);

		assertThat(initial.allowed()).isTrue();
		assertDenied(fin, DenyReason.REVOKED);
	}

	@Test
	@DisplayName("C21 P02/ms01 appended to an authorised P01 selection: deny the mixed-patient scope")
	void c21_mixedPatients() {
		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04, ms05, p02ms01), DenyReason.VERSION_NOT_IN_SCOPE);
	}

	// --- additional rows (Faz 8 plan, FR-15, K6) ---------------------------------------------------

	@Test
	@DisplayName("X01 research asked for with a treatment grant to the researcher: deny (R05)")
	void x01_treatmentGrantForResearch() {
		Bytes32 g = OpaqueIds.newRequestId();
		chain.grant(g, P01, RESEARCHER, Purpose.TREATMENT, chain.grants.get(grant).scopeCommitment(), expiresAt);

		assertDenied(check(g, RESEARCHER, Purpose.RESEARCH, P01, ms04), DenyReason.PURPOSE_MISMATCH);
	}

	@Test
	@DisplayName("X02 a correction of a granted version that the grant does not name: deny (FR-15)")
	void x02_correctionNotInGrant() {
		Bytes32 ms04v2 = f.pipeline.store(P01, "{\"fixture\":\"P01/ms04 v2\"}".getBytes(StandardCharsets.UTF_8),
				"MedicationStatement", "map-v1", ms04).versionId();

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04v2), DenyReason.VERSION_NOT_IN_SCOPE);
	}

	@Test
	@DisplayName("X03 a granted version retired after the grant: deny (K6)")
	void x03_retiredAfterGrant() {
		AnchoredVersion live = f.anchors.anchoredVersion(ms05).orElseThrow();
		f.anchors.set(ms05, new AnchoredVersion(ms05, live.owner(), live.ciphertextDigest(), Bytes32.ZERO,
				live.registeredAt(), true));

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms05), DenyReason.VERSION_RETIRED);
		assertThat(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04).allowed()).isTrue();
	}

	@Test
	@DisplayName("X04 a granted version whose on-chain digest no longer matches the stored one: deny")
	void x04_digestMismatch() {
		f.anchors.set(ms04, new AnchoredVersion(ms04, P01, Bytes32.fromHex("0x" + "77".repeat(32)), Bytes32.ZERO, 1, false));

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.VERSION_UNREGISTERED);
	}

	@Test
	@DisplayName("X05 a grant whose scope the patient never registered with the gateway: deny")
	void x05_unknownScope() {
		Bytes32 g = OpaqueIds.newRequestId();
		chain.grant(g, P01, CLINICIAN_A, Purpose.TREATMENT, ScopeCommitment.compute(P01, List.of(ms04, a01)), expiresAt);

		assertDenied(check(g, CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.SCOPE_UNKNOWN);
	}

	@Test
	@DisplayName("X06 chain unreadable: no decision at all, the caller fails closed")
	void x06_chainDown() {
		chain.down = true;

		assertThatThrownBy(() -> check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04))
				.isInstanceOf(ChainUnavailableException.class);
		verify(keys, never()).unwrap(any(), any());
	}

	@Test
	@DisplayName("X07 empty or duplicated version request: deny as malformed")
	void x07_malformedRequest() {
		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01), DenyReason.INVALID_REQUEST);
		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04, ms04), DenyReason.INVALID_REQUEST);
	}

	@Test
	@DisplayName("X08 revocation wins over expiry, as on chain")
	void x08_revokedAndExpired() {
		chain.revoke(grant);
		chain.time.set(expiresAt + 10);

		assertDenied(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04), DenyReason.REVOKED);
	}

	// --- TC-SEC-002 (guard part) ---------------------------------------------------------------------

	@Test
	@DisplayName("TC-SEC-002 concurrent P01 and P02 decisions see only their own scopes")
	void sec002_concurrentPatientIsolation() throws Exception {
		Bytes32 p02ms02 = store(P02, "P02/ms02");
		Scope p02Scope = scopes.register(P02, List.of(p02ms01, p02ms02));
		Bytes32 p02Grant = OpaqueIds.newRequestId();
		chain.grant(p02Grant, P02, CLINICIAN_B, Purpose.TREATMENT, p02Scope.commitment(), expiresAt);

		ExecutorService pool = Executors.newFixedThreadPool(8);
		try {
			List<Future<ConsentDecision>> p01 = new ArrayList<>();
			List<Future<ConsentDecision>> p02 = new ArrayList<>();
			for (int i = 0; i < 20; i++) {
				p01.add(pool.submit((Callable<ConsentDecision>) () -> check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04, ms05)));
				p02.add(pool.submit((Callable<ConsentDecision>) () -> check(p02Grant, CLINICIAN_B, Purpose.TREATMENT, P02,
						p02ms01, p02ms02)));
			}
			for (Future<ConsentDecision> d : p01) {
				assertThat(d.get().allowed()).isTrue();
				assertThat(d.get().versionIds()).containsExactlyInAnyOrder(ms04, ms05).doesNotContain(p02ms01, p02ms02);
				assertThat(d.get().scope().patient()).isEqualTo(P01);
			}
			for (Future<ConsentDecision> d : p02) {
				assertThat(d.get().allowed()).isTrue();
				assertThat(d.get().versionIds()).containsExactlyInAnyOrder(p02ms01, p02ms02).doesNotContain(ms04, ms05);
				assertThat(d.get().scope().patient()).isEqualTo(P02);
			}
		}
		finally {
			pool.shutdownNow();
		}
	}

	@Test
	@DisplayName("TC-SEC-002 copied opaque ids: P02's clinician presents P01's grant and versions")
	void sec002_copiedIdentifiers() {
		assertDenied(check(CLINICIAN_B, Purpose.TREATMENT, P01, ms04, ms05), DenyReason.RECIPIENT_MISMATCH);
		assertDenied(check(RESEARCHER, Purpose.TREATMENT, P01, ms04), DenyReason.RECIPIENT_MISMATCH);
		// isolation persists: the valid request still passes afterwards
		assertThat(check(CLINICIAN_A, Purpose.TREATMENT, P01, ms04).allowed()).isTrue();
	}
}
