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

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.keys.KeyServiceException;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.manifest.StorageManifestRepository;

class StoragePipelineStoreTest {

	static final byte[] RECORD = """
			{"mappingVersion":"map-v1","fhirResource":{"resourceType":"Observation","id":"syn-obs-1",\
			"status":"final","code":{"text":"synthetic heart rate"}}}""".getBytes(StandardCharsets.UTF_8);

	@TempDir
	Path dir;

	private PipelineFixture f;

	@BeforeEach
	void start() throws IOException {
		f = new PipelineFixture(dir.resolve("dev.kek"));
	}

	@AfterEach
	void stop() {
		f.close();
	}

	@Test
	void storeEncryptsPinsAndRecordsTheVersion() {
		StoredVersion stored = f.pipeline.store(PipelineFixture.PATIENT, RECORD, "Observation", "map-v1", null);

		assertThat(stored.versionId().isZero()).isFalse();
		assertThat(stored.replacesVersionId()).isEqualTo(Bytes32.ZERO);
		assertThat(stored.isCorrection()).isFalse();

		String cid = f.nodeA.pins.iterator().next();
		assertThat(f.nodeA.pins).containsExactly(cid);
		assertThat(f.nodeB.pins).containsExactly(cid);
		byte[] envelope = f.nodeA.local.get(cid);
		assertThat(Digests.sha256(envelope)).isEqualTo(stored.ciphertextDigest());
		assertThat(new String(envelope, StandardCharsets.ISO_8859_1)).startsWith("CCE1")
				.doesNotContain("synthetic heart rate");

		StorageManifestEntry entry = f.manifest.findByVersionId(stored.versionId()).orElseThrow();
		assertThat(entry.owner()).isEqualTo(PipelineFixture.PATIENT);
		assertThat(entry.resourceType()).isEqualTo("Observation");
		assertThat(entry.mappingVersion()).isEqualTo("map-v1");
		assertThat(entry.ciphertextDigest()).isEqualTo(stored.ciphertextDigest());
		assertThat(entry.retired()).isFalse();
		assertThat(new String(entry.cidEncrypted(), StandardCharsets.ISO_8859_1)).doesNotContain(cid);
	}

	@Test
	void everyStoreUsesAFreshVersionIdKeyAndNonce() {
		StoredVersion first = f.pipeline.store(PipelineFixture.PATIENT, RECORD, "Observation", "map-v1", null);
		StoredVersion second = f.pipeline.store(PipelineFixture.PATIENT, RECORD, "Observation", "map-v1", null);

		assertThat(second.versionId()).isNotEqualTo(first.versionId());
		assertThat(second.ciphertextDigest()).isNotEqualTo(first.ciphertextDigest());
		StorageManifestEntry a = f.manifest.findByVersionId(first.versionId()).orElseThrow();
		StorageManifestEntry b = f.manifest.findByVersionId(second.versionId()).orElseThrow();
		assertThat(b.wrappedKey()).isNotEqualTo(a.wrappedKey());
		assertThat(f.nodeA.pins).hasSize(2);
	}

	@Test
	void invalidInputIsRejectedBeforeAnythingIsStored() {
		assertThatThrownBy(() -> f.pipeline.store(null, RECORD, "Observation", "map-v1", null))
				.isInstanceOf(ValidationFailedException.class).hasMessageContaining("ownerAddress");
		assertThatThrownBy(() -> f.pipeline.store(PipelineFixture.PATIENT, new byte[0], "Observation", "map-v1", null))
				.isInstanceOf(ValidationFailedException.class).hasMessageContaining("payload");
		assertThatThrownBy(() -> f.pipeline.store(PipelineFixture.PATIENT, RECORD, "Patient", "map-v1", null))
				.isInstanceOf(ValidationFailedException.class).hasMessageContaining("resourceType");
		assertThatThrownBy(() -> f.pipeline.store(PipelineFixture.PATIENT, RECORD, "Observation", " bad version", null))
				.isInstanceOf(ValidationFailedException.class).hasMessageContaining("mappingVersion");
		assertThatThrownBy(() -> f.pipeline.store(PipelineFixture.PATIENT,
				new byte[StoragePipeline.MAX_PLAINTEXT_BYTES + 1], "Observation", "map-v1", null))
				.isInstanceOf(ValidationFailedException.class).hasMessageContaining("16 MiB");

		assertThat(f.nodeA.calls).isEmpty();
		assertThat(f.manifest.count()).isZero();
	}

	@Test
	void aMissingKekStopsTheStoreBeforeIpfs() {
		StoragePipeline noKek = new StoragePipeline(PipelineFixture.keyService(dir.resolve("absent.kek"), false),
				f.cipher, f.objects, f.manifest, f.anchors);

		assertThatThrownBy(() -> noKek.store(PipelineFixture.PATIENT, RECORD, "Observation", "map-v1", null))
				.isInstanceOf(KeyServiceException.class);
		assertThat(f.nodeA.calls).isEmpty();
		assertThat(f.manifest.count()).isZero();
	}

	@Test
	void unavailableIpfsLeavesNoManifestRow() {
		f.nodeB.fault.set(FakeKuboNode.Fault.ERROR_500);

		assertThatThrownBy(() -> f.pipeline.store(PipelineFixture.PATIENT, RECORD, "Observation", "map-v1", null))
				.isInstanceOf(StorageUnavailableException.class);
		assertThat(f.manifest.count()).isZero();
		assertThat(f.nodeA.pins).isEmpty();
	}

	@Test
	void aFailedManifestWriteUnpinsTheEnvelope() {
		f.jdbc.sql("DROP TABLE storage_manifest").update();
		StoragePipeline broken = new StoragePipeline(f.keys, f.cipher, f.objects, new StorageManifestRepository(f.jdbc),
				f.anchors);

		assertThatThrownBy(() -> broken.store(PipelineFixture.PATIENT, RECORD, "Observation", "map-v1", null))
				.isInstanceOf(org.springframework.dao.DataAccessException.class);
		assertThat(f.nodeA.pins).isEmpty();
		assertThat(f.nodeB.pins).isEmpty();
	}
}
