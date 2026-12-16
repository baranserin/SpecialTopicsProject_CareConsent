package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Arrays;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.EnvelopeCodec;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.keys.WrappedKey;
import com.careconsent.gateway.manifest.StorageManifestEntry;

/** S11 / FR-15: a correction is a new version and never changes the one it replaces. */
class StoragePipelineCorrectionTest {

	private static final byte[] ORIGINAL = "{\"synthetic\":\"systolic 150\"}".getBytes(StandardCharsets.UTF_8);

	private static final byte[] CORRECTED = "{\"synthetic\":\"systolic 115\"}".getBytes(StandardCharsets.UTF_8);

	@TempDir
	Path dir;

	private PipelineFixture f;

	private StoredVersion original;

	@BeforeEach
	void start() throws IOException {
		f = new PipelineFixture(dir.resolve("dev.kek"));
		original = f.pipeline.store(PipelineFixture.PATIENT, ORIGINAL, "Observation", "map-v1", null);
	}

	@AfterEach
	void stop() {
		f.close();
	}

	@Test
	void aCorrectionGetsFreshIdentifiersKeysAndStorage() {
		StorageManifestEntry before = f.manifest.findByVersionId(original.versionId()).orElseThrow();

		StoredVersion correction = f.pipeline.store(PipelineFixture.PATIENT, CORRECTED, "Observation", "map-v1",
				original.versionId());

		assertThat(correction.isCorrection()).isTrue();
		assertThat(correction.replacesVersionId()).isEqualTo(original.versionId());
		assertThat(correction.versionId()).isNotEqualTo(original.versionId());
		assertThat(correction.ciphertextDigest()).isNotEqualTo(original.ciphertextDigest());

		StorageManifestEntry added = f.manifest.findByVersionId(correction.versionId()).orElseThrow();
		assertThat(added.wrappedKey()).isNotEqualTo(before.wrappedKey());
		assertThat(f.nodeA.pins).hasSize(2);
	}

	@Test
	void theReplacedVersionStaysExactlyAsItWas() {
		StorageManifestEntry before = f.manifest.findByVersionId(original.versionId()).orElseThrow();

		f.pipeline.store(PipelineFixture.PATIENT, CORRECTED, "Observation", "map-v1", original.versionId());

		assertThat(f.manifest.findByVersionId(original.versionId())).contains(before);
		assertThat(f.pipeline.load(original.versionId()).plaintext()).isEqualTo(ORIGINAL);
	}

	@Test
	void bothVersionsRemainReadable() {
		StoredVersion correction = f.pipeline.store(PipelineFixture.PATIENT, CORRECTED, "Observation", "map-v1",
				original.versionId());

		assertThat(f.pipeline.load(original.versionId()).plaintext()).isEqualTo(ORIGINAL);
		LoadedVersion loaded = f.pipeline.load(correction.versionId());
		assertThat(loaded.plaintext()).isEqualTo(CORRECTED);
		assertThat(loaded.replacesVersionId()).isEqualTo(original.versionId());
	}

	@Test
	void aCorrectionCanItselfBeCorrected() {
		StoredVersion second = f.pipeline.store(PipelineFixture.PATIENT, CORRECTED, "Observation", "map-v1",
				original.versionId());
		StoredVersion third = f.pipeline.store(PipelineFixture.PATIENT, ORIGINAL, "Observation", "map-v2",
				second.versionId());

		assertThat(f.pipeline.load(third.versionId()).replacesVersionId()).isEqualTo(second.versionId());
	}

	@Test
	void anUnknownPredecessorAndAnotherPatientsVersionGetTheSameRefusal() {
		long rows = f.manifest.count();

		assertThatThrownBy(() -> f.pipeline.store(PipelineFixture.PATIENT, CORRECTED, "Observation", "map-v1",
				OpaqueIds.newVersionId()))
				.isInstanceOf(ValidationFailedException.class)
				.hasMessage("replacesVersionId does not name a stored version of this owner");
		assertThatThrownBy(() -> f.pipeline.store(PipelineFixture.OTHER_PATIENT, CORRECTED, "Observation", "map-v1",
				original.versionId()))
				.isInstanceOf(ValidationFailedException.class)
				.hasMessage("replacesVersionId does not name a stored version of this owner");

		assertThat(f.manifest.count()).isEqualTo(rows);
		assertThat(f.nodeA.pins).hasSize(1);
	}

	@Test
	void aCorrectionKeepsTheResourceType() {
		assertThatThrownBy(() -> f.pipeline.store(PipelineFixture.PATIENT, CORRECTED, "Condition", "map-v1",
				original.versionId()))
				.isInstanceOf(ValidationFailedException.class)
				.hasMessageContaining("resourceType");
	}

	@Test
	void correctionUsesFreshDekNonceAndCidWithoutMutatingPredecessorEnvelope() {
		StorageManifestEntry v1Entry = f.manifest.findByVersionId(original.versionId()).orElseThrow();
		String v1Cid = new String(f.keys.openField(StoragePipeline.CID_FIELD, original.versionId(), v1Entry.cidEncrypted()),
				StandardCharsets.US_ASCII);
		byte[] v1EnvA = f.nodeA.local.get(v1Cid).clone();
		byte[] v1EnvB = f.nodeB.local.get(v1Cid).clone();
		byte[] v1Nonce = EnvelopeCodec.decode(v1EnvA).nonce();
		Bytes32 v1DekFingerprint = dekFingerprint(original.versionId(), v1Entry);

		StoredVersion correction = f.pipeline.store(PipelineFixture.PATIENT, CORRECTED, "Observation", "map-v1",
				original.versionId());
		StorageManifestEntry v2Entry = f.manifest.findByVersionId(correction.versionId()).orElseThrow();
		String v2Cid = new String(
				f.keys.openField(StoragePipeline.CID_FIELD, correction.versionId(), v2Entry.cidEncrypted()),
				StandardCharsets.US_ASCII);
		byte[] v2EnvA = f.nodeA.local.get(v2Cid);
		byte[] v2EnvB = f.nodeB.local.get(v2Cid);
		byte[] v2Nonce = EnvelopeCodec.decode(v2EnvA).nonce();
		Bytes32 v2DekFingerprint = dekFingerprint(correction.versionId(), v2Entry);

		assertThat(v2Cid).isNotEqualTo(v1Cid);
		assertThat(f.nodeA.pins).contains(v1Cid, v2Cid);
		assertThat(f.nodeB.pins).contains(v1Cid, v2Cid);
		assertThat(v2EnvA).isEqualTo(v2EnvB);
		assertThat(Arrays.equals(v1EnvA, v2EnvA)).isFalse();
		assertThat(Arrays.equals(v1Nonce, v2Nonce)).as("fresh 96-bit AES-GCM nonce").isFalse();
		assertThat(v2DekFingerprint).as("fresh 256-bit DEK").isNotEqualTo(v1DekFingerprint);

		// Predecessor remains byte-for-byte untouched in manifest and on both private IPFS nodes
		assertThat(f.manifest.findByVersionId(original.versionId())).contains(v1Entry);
		assertThat(f.nodeA.local.get(v1Cid)).isEqualTo(v1EnvA);
		assertThat(f.nodeB.local.get(v1Cid)).isEqualTo(v1EnvB);
		assertThat(Digests.sha256(f.nodeA.local.get(v1Cid))).isEqualTo(original.ciphertextDigest());
	}

	private Bytes32 dekFingerprint(Bytes32 versionId, StorageManifestEntry entry) {
		try (DataKey dek = f.keys.unwrap(versionId, WrappedKey.fromBytes(entry.wrappedKey()))) {
			byte[] raw = dek.copyMaterial();
			try {
				return Digests.sha256(raw);
			}
			finally {
				Arrays.fill(raw, (byte) 0);
			}
		}
	}

	@Test
	void theZeroIdMeansAnInitialVersion() {
		StoredVersion fresh = f.pipeline.store(PipelineFixture.PATIENT, CORRECTED, "Observation", "map-v1",
				Bytes32.ZERO);
		assertThat(fresh.isCorrection()).isFalse();
	}
}
