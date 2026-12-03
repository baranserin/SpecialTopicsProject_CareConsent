package com.careconsent.gateway.chain;

import static com.careconsent.gateway.chain.AnvilTestChain.CLINICIAN;
import static com.careconsent.gateway.chain.AnvilTestChain.PATIENT;
import static com.careconsent.gateway.chain.AnvilTestChain.PATIENT_KEY;
import static com.careconsent.gateway.chain.AnvilTestChain.RESEARCHER;
import static com.careconsent.gateway.chain.AnvilTestChain.RESEARCHER_KEY;
import static com.careconsent.gateway.chain.AnvilTestChain.randomId;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigInteger;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.abi.datatypes.generated.Uint64;

import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;

/**
 * The EVM adapter against the real contracts on a local Anvil. Off by default; start Anvil, run
 * {@code scripts/chain/deploy-local.sh}, then {@code ./mvnw test -Dgroups=chain -DexcludedGroups=}.
 *
 * <p>Wallet transactions are sent with Anvil's public development keys from test code only, standing
 * in for MetaMask. Each test runs inside an {@code evm_snapshot} and is rolled back afterwards.
 */
@Tag("chain")
class AnvilChainIntegrationTest {

	private AnvilTestChain chain;

	private ChainClient client;

	@BeforeEach
	void open() {
		chain = new AnvilTestChain();
		client = chain.client;
	}

	@AfterEach
	void close() {
		chain.close();
	}

	@Test
	void theDeployedGatewaySignerIsAllowlisted() {
		assertThat(client.snapshot().isGatewayAuthorized(client.gatewayAddress())).isTrue();
		assertThat(client.snapshot().isGatewayAuthorized(PATIENT)).isFalse();
	}

	@Test
	void aVersionRegisteredByThePatientIsReadBack() {
		Bytes32 versionId = randomId();
		Bytes32 digest = Digests.sha256("synthetic envelope".getBytes());
		ConfirmedTransaction tx = chain.registerVersion(PATIENT_KEY, versionId, digest, Bytes32.ZERO);

		ChainSnapshot snapshot = client.snapshot();
		assertThat(snapshot.now().blockNumber()).isGreaterThanOrEqualTo(tx.blockNumber());
		assertThat(snapshot.versionExists(versionId)).isTrue();
		AnchoredVersion anchored = snapshot.getVersion(versionId).orElseThrow();
		assertThat(anchored.owner()).isEqualTo(PATIENT);
		assertThat(anchored.ciphertextDigest()).isEqualTo(digest);
		assertThat(anchored.replacesVersionId()).isEqualTo(Bytes32.ZERO);
		assertThat(anchored.retired()).isFalse();
		assertThat(snapshot.verifyDigest(versionId, digest)).isTrue();
		assertThat(snapshot.verifyDigest(versionId, Digests.sha256(new byte[] { 1 }))).isFalse();

		Bytes32 unknown = randomId();
		assertThat(snapshot.versionExists(unknown)).isFalse();
		assertThat(snapshot.getVersion(unknown)).isEmpty();
		assertThat(client.anchoredVersion(versionId)).contains(anchored);
	}

	@Test
	void aGrantAuthorisesExactlyItsGranteePurposeAndScopeUntilExpiryInBlockTime() {
		Bytes32 v1 = randomId();
		Bytes32 v2 = randomId();
		chain.registerVersion(PATIENT_KEY, v1, Digests.sha256(new byte[] { 1 }), Bytes32.ZERO);
		chain.registerVersion(PATIENT_KEY, v2, Digests.sha256(new byte[] { 2 }), Bytes32.ZERO);
		Bytes32 scope = ScopeCommitment.compute(PATIENT, List.of(v2, v1));
		Bytes32 grantId = randomId();
		long expiresAt = client.now().timestamp() + 100;
		chain.grantAccess(PATIENT_KEY, grantId, CLINICIAN, Purpose.TREATMENT, scope, expiresAt);

		ChainSnapshot snapshot = client.snapshot();
		ConsentGrant grant = snapshot.getGrant(grantId).orElseThrow();
		assertThat(grant.owner()).isEqualTo(PATIENT);
		assertThat(grant.grantee()).isEqualTo(CLINICIAN);
		assertThat(grant.purpose()).isEqualTo(Purpose.TREATMENT);
		assertThat(grant.scopeCommitment()).as("the contract stores what ScopeCommitment computed").isEqualTo(scope);
		assertThat(grant.expiresAt()).isEqualTo(expiresAt);
		assertThat(snapshot.getGrantStatus(grantId)).isEqualTo(GrantStatus.ACTIVE);
		assertThat(snapshot.isAccessAuthorized(grantId, CLINICIAN, Purpose.TREATMENT, scope)).isTrue();
		assertThat(snapshot.isAccessAuthorized(grantId, CLINICIAN, Purpose.RESEARCH, scope)).isFalse();
		assertThat(snapshot.isAccessAuthorized(grantId, RESEARCHER, Purpose.TREATMENT, scope)).isFalse();
		assertThat(snapshot.isAccessAuthorized(grantId, CLINICIAN, Purpose.TREATMENT,
				ScopeCommitment.compute(PATIENT, List.of(v1)))).isFalse();
		assertThat(snapshot.getGrant(randomId())).isEmpty();

		chain.mineAt(expiresAt - 1);
		ChainSnapshot lastSecond = client.snapshot();
		assertThat(lastSecond.now().timestamp()).isEqualTo(expiresAt - 1);
		assertThat(lastSecond.isAccessAuthorized(grantId, CLINICIAN, Purpose.TREATMENT, scope)).isTrue();
		assertThat(grant.statusAt(lastSecond.now().timestamp())).isEqualTo(GrantStatus.ACTIVE);

		chain.mineAt(expiresAt);
		ChainSnapshot atExpiry = client.snapshot();
		assertThat(atExpiry.now().timestamp()).isEqualTo(expiresAt);
		assertThat(atExpiry.isAccessAuthorized(grantId, CLINICIAN, Purpose.TREATMENT, scope)).isFalse();
		assertThat(atExpiry.getGrantStatus(grantId)).isEqualTo(GrantStatus.EXPIRED);
		assertThat(grant.statusAt(atExpiry.now().timestamp())).as("gateway and contract agree").isEqualTo(GrantStatus.EXPIRED);

		assertThatThrownBy(() -> client.recordRelease(randomId(), grantId, CLINICIAN, Purpose.TREATMENT, scope, randomId()))
				.isInstanceOfSatisfying(ChainRevertException.class, ex -> assertThat(ex.errorName()).isEqualTo("GrantIsExpired"));
	}

	@Test
	void aRevokedGrantCannotBeReleased() {
		Bytes32 v = randomId();
		chain.registerVersion(PATIENT_KEY, v, Digests.sha256(new byte[] { 3 }), Bytes32.ZERO);
		Bytes32 scope = ScopeCommitment.compute(PATIENT, List.of(v));
		Bytes32 grantId = randomId();
		chain.grantAccess(PATIENT_KEY, grantId, CLINICIAN, Purpose.TREATMENT, scope, client.now().timestamp() + 3600);
		chain.sendAs(PATIENT_KEY, ChainClient.CONSENT_MANAGER, "revokeGrant", AbiValues.bytes32(grantId));

		assertThat(client.snapshot().getGrantStatus(grantId)).isEqualTo(GrantStatus.REVOKED);
		assertThatThrownBy(() -> client.recordRelease(randomId(), grantId, CLINICIAN, Purpose.TREATMENT, scope, randomId()))
				.isInstanceOfSatisfying(ChainRevertException.class, ex -> assertThat(ex.errorName()).isEqualTo("GrantIsRevoked"));
	}

	@Test
	void theGatewayAnchorsAResearchReleaseAndSettlesItExactlyOnce() {
		Bytes32 v = randomId();
		chain.registerVersion(PATIENT_KEY, v, Digests.sha256(new byte[] { 4 }), Bytes32.ZERO);
		Bytes32 scope = ScopeCommitment.compute(PATIENT, List.of(v));
		long now = client.now().timestamp();

		Bytes32 requestId = randomId();
		chain.sendAs(RESEARCHER_KEY, ChainClient.RESEARCH_SETTLEMENT, "fundResearchRequest", AbiValues.bytes32(requestId),
				AbiValues.address(PATIENT), AbiValues.bytes32(scope), new Uint256(10), new Uint64(now + 3600));
		Bytes32 grantId = randomId();
		chain.grantAccess(PATIENT_KEY, grantId, RESEARCHER, Purpose.RESEARCH, scope, now + 3600);

		Bytes32 releaseId = randomId();
		Bytes32 receipt = Digests.sha256("encrypted receipt bytes".getBytes());
		ConfirmedTransaction anchored = client.recordRelease(releaseId, grantId, RESEARCHER, Purpose.RESEARCH, scope, receipt);
		assertThat(anchored.blockNumber()).isGreaterThan(chain.startBlock);

		ChainSnapshot afterRelease = client.snapshot();
		assertThat(afterRelease.releaseExists(releaseId)).isTrue();
		assertThat(afterRelease.verifyReceiptCommitment(releaseId, receipt)).isTrue();
		assertThat(afterRelease.verifyReceiptCommitment(releaseId, randomId())).isFalse();
		assertThat(afterRelease.isReleaseSettled(releaseId)).isFalse();
		assertThat(afterRelease.getRequest(requestId).orElseThrow().status()).isEqualTo(RequestStatus.FUNDED);

		client.settleResearch(requestId, releaseId);
		ChainSnapshot afterSettle = client.snapshot();
		ResearchRequest request = afterSettle.getRequest(requestId).orElseThrow();
		assertThat(afterSettle.isReleaseSettled(releaseId)).isTrue();
		assertThat(request.status()).isEqualTo(RequestStatus.SETTLED);
		assertThat(request.settledReleaseId()).isEqualTo(releaseId);
		assertThat(request.researcher()).isEqualTo(RESEARCHER);
		assertThat(request.patient()).isEqualTo(PATIENT);
		assertThat(request.fee()).isEqualTo(BigInteger.TEN);
		assertThat(afterSettle.getRequest(randomId())).isEmpty();

		assertThatThrownBy(() -> client.settleResearch(requestId, releaseId))
				.isInstanceOfSatisfying(ChainRevertException.class,
						ex -> assertThat(ex.errorName()).isIn("ReleaseAlreadySettled", "RequestAlreadySettled"));
	}

	@Test
	void aTreatmentGrantCannotSettleResearch() {
		Bytes32 v = randomId();
		chain.registerVersion(PATIENT_KEY, v, Digests.sha256(new byte[] { 5 }), Bytes32.ZERO);
		Bytes32 scope = ScopeCommitment.compute(PATIENT, List.of(v));
		long now = client.now().timestamp();
		Bytes32 requestId = randomId();
		chain.sendAs(RESEARCHER_KEY, ChainClient.RESEARCH_SETTLEMENT, "fundResearchRequest", AbiValues.bytes32(requestId),
				AbiValues.address(PATIENT), AbiValues.bytes32(scope), new Uint256(10), new Uint64(now + 3600));
		Bytes32 grantId = randomId();
		chain.grantAccess(PATIENT_KEY, grantId, RESEARCHER, Purpose.TREATMENT, scope, now + 3600);
		Bytes32 releaseId = randomId();
		client.recordRelease(releaseId, grantId, RESEARCHER, Purpose.TREATMENT, scope, randomId());

		assertThatThrownBy(() -> client.settleResearch(requestId, releaseId))
				.isInstanceOfSatisfying(ChainRevertException.class, ex -> assertThat(ex.errorName()).isEqualTo("NotResearchPurpose"));
		assertThat(client.snapshot().isReleaseSettled(releaseId)).isFalse();
	}
}
