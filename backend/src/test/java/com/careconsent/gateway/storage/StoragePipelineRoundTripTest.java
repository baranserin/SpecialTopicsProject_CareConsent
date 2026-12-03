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
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.OpaqueIds;

class StoragePipelineRoundTripTest {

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
	void aStoredVersionLoadsBackByteForByte() {
		StoredVersion stored = f.pipeline.store(PipelineFixture.PATIENT, StoragePipelineStoreTest.RECORD,
				"Observation", "map-v1", null);

		LoadedVersion loaded = f.pipeline.load(stored.versionId());

		assertThat(loaded.plaintext()).isEqualTo(StoragePipelineStoreTest.RECORD);
		assertThat(loaded.versionId()).isEqualTo(stored.versionId());
		assertThat(loaded.ciphertextDigest()).isEqualTo(stored.ciphertextDigest());
		assertThat(loaded.owner()).isEqualTo(PipelineFixture.PATIENT);
		assertThat(loaded.resourceType()).isEqualTo("Observation");
		assertThat(loaded.mappingVersion()).isEqualTo("map-v1");
		assertThat(loaded.replacesVersionId()).isEqualTo(Bytes32.ZERO);
		assertThat(loaded.toString()).doesNotContain("synthetic heart rate");
	}

	@Test
	void manyVersionsRoundTripIndependently() {
		for (int i = 0; i < 25; i++) {
			byte[] record = ("{\"synthetic\":" + i + "}").getBytes(StandardCharsets.UTF_8);
			StoredVersion stored = f.pipeline.store(PipelineFixture.PATIENT, record, "Condition", "map-v1", null);
			assertThat(f.pipeline.load(stored.versionId()).plaintext()).isEqualTo(record);
		}
	}

	@Test
	void loadingFallsBackToTheSecondNode() {
		StoredVersion stored = f.pipeline.store(PipelineFixture.PATIENT, StoragePipelineStoreTest.RECORD,
				"Observation", "map-v1", null);
		f.nodeA.close();

		assertThat(f.pipeline.load(stored.versionId()).plaintext()).isEqualTo(StoragePipelineStoreTest.RECORD);
	}

	@Test
	void anUnknownVersionIsReportedWithoutTouchingIpfs() {
		assertThatThrownBy(() -> f.pipeline.load(OpaqueIds.newVersionId()))
				.isInstanceOf(UnknownVersionException.class);
		assertThatThrownBy(() -> f.pipeline.load(Bytes32.ZERO)).isInstanceOf(ValidationFailedException.class);
		assertThat(f.nodeA.calls).isEmpty();
	}
}
