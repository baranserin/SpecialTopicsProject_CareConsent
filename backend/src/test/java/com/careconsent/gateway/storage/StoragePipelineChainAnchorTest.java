package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ChainUnavailableException;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;

/**
 * FR-08 / FR-09: {@code load} also requires the version to be registered on chain by its owner with
 * the digest of the envelope actually fetched. The chain is checked before anything is decrypted.
 */
class StoragePipelineChainAnchorTest {

	private static final String SECRET_MARKER = "synthetic-planted-clinical-text";

	private static final byte[] RECORD = ("{\"note\":\"" + SECRET_MARKER + "\"}").getBytes(StandardCharsets.UTF_8);

	@TempDir
	Path dir;

	private PipelineFixture f;

	private StoredVersion stored;

	@BeforeEach
	void start() throws IOException {
		f = new PipelineFixture(dir.resolve("dev.kek"));
		stored = f.pipeline.store(PipelineFixture.PATIENT, RECORD, "Observation", "map-v1", null);
	}

	@AfterEach
	void stop() {
		f.close();
	}

	private AnchoredVersion anchored(com.careconsent.gateway.ids.EvmAddress owner, Bytes32 digest) {
		return new AnchoredVersion(stored.versionId(), owner, digest, Bytes32.ZERO, 1767225600L, false);
	}

	@Test
	void aRegisteredVersionWithTheSameDigestLoads() {
		f.anchors.set(stored.versionId(), anchored(PipelineFixture.PATIENT, stored.ciphertextDigest()));
		assertThat(f.pipeline.load(stored.versionId()).plaintext()).isEqualTo(RECORD);
	}

	@Test
	void aVersionThePatientHasNotRegisteredIsNotReleased() {
		f.anchors.unregister(stored.versionId());
		assertThatThrownBy(() -> f.pipeline.load(stored.versionId()))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("not registered on chain");
	}

	@Test
	void aDifferentOnChainDigestIsRejected() {
		f.anchors.set(stored.versionId(), anchored(PipelineFixture.PATIENT, Digests.sha256(new byte[] { 1 })));
		assertThatThrownBy(() -> f.pipeline.load(stored.versionId()))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("on-chain registration")
				.hasMessageNotContaining(SECRET_MARKER);
	}

	@Test
	void aManifestRewrittenTogetherWithTheObjectIsStillCaughtByTheChain() {
		// An attacker with write access to IPFS and the manifest replaces the envelope and its manifest
		// digest consistently. Only the chain, written by the patient's wallet, still has the old digest.
		f.anchors.set(stored.versionId(), anchored(PipelineFixture.PATIENT, stored.ciphertextDigest()));
		String cid = f.nodeA.pins.iterator().next();
		byte[] forged = f.nodeA.local.get(cid).clone();
		forged[forged.length - 1] ^= 0x01;
		f.replaceObject(cid, forged);
		f.jdbc.sql("UPDATE storage_manifest SET ciphertext_digest = :d WHERE version_id = :id")
				.param("d", Digests.sha256(forged).toBytes()).param("id", stored.versionId().toBytes()).update();

		assertThatThrownBy(() -> f.pipeline.load(stored.versionId()))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("on-chain registration");
	}

	@Test
	void aVersionRegisteredByAnotherWalletIsRejected() {
		f.anchors.set(stored.versionId(), anchored(PipelineFixture.OTHER_PATIENT, stored.ciphertextDigest()));
		assertThatThrownBy(() -> f.pipeline.load(stored.versionId()))
				.isInstanceOf(IntegrityException.class).hasMessageContaining("owner");
	}

	@Test
	void anUnreadableChainFailsClosed() {
		f.anchors.down = true;
		assertThatThrownBy(() -> f.pipeline.load(stored.versionId())).isInstanceOf(ChainUnavailableException.class);
	}

	@Test
	void theDevRoundTripLoadSkipsOnlyTheChainCheck() {
		f.anchors.unregister(stored.versionId());
		assertThat(f.pipeline.loadUnanchored(stored.versionId()).plaintext()).isEqualTo(RECORD);

		String cid = f.nodeA.pins.iterator().next();
		byte[] tampered = f.nodeA.local.get(cid).clone();
		tampered[tampered.length - 1] ^= 0x01;
		f.replaceObject(cid, tampered);
		assertThatThrownBy(() -> f.pipeline.loadUnanchored(stored.versionId())).isInstanceOf(IntegrityException.class);
	}
}
