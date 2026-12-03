package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;

import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.manifest.StorageManifestRepository;

/**
 * The first encrypted IPFS round trip against the real two-node private network started with
 * {@code scripts/ipfs/private-ipfs.*}. Off by default; run with {@code ./mvnw test -Dgroups=ipfs -DexcludedGroups=}.
 */
@Tag("ipfs")
class PrivateIpfsPipelineIntegrationTest {

	private static final String NODE_A = env("CC_IPFS_NODE_A_API", "http://127.0.0.1:5001");

	private static final String NODE_B = env("CC_IPFS_NODE_B_API", "http://127.0.0.1:5002");

	@TempDir
	Path dir;

	private EmbeddedDatabase db;

	private KeyService keys;

	private EncryptedObjectStore objects;

	private StorageManifestRepository manifest;

	private StoragePipeline pipeline;

	private static String env(String name, String fallback) {
		String value = System.getenv(name);
		return value == null || value.isBlank() ? fallback : value;
	}

	@BeforeEach
	void open() {
		db = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.H2)
				.addScript("schema.sql").build();
		manifest = new StorageManifestRepository(JdbcClient.create(db));
		keys = PipelineFixture.keyService(dir.resolve("it.kek"), true);
		objects = new EncryptedObjectStore(
				new IpfsClient("node-a", NODE_A, Duration.ofSeconds(2), Duration.ofSeconds(30)),
				new IpfsClient("node-b", NODE_B, Duration.ofSeconds(2), Duration.ofSeconds(30)));
		pipeline = new StoragePipeline(keys, new AesGcmCipher(), objects, manifest, new FakeAnchors(manifest));
	}

	@AfterEach
	void close() {
		db.shutdown();
	}

	private Cid cidOf(StoredVersion stored) {
		byte[] sealed = manifest.findByVersionId(stored.versionId()).orElseThrow().cidEncrypted();
		return Cid.of(new String(keys.openField(StoragePipeline.CID_FIELD, stored.versionId(), sealed),
				StandardCharsets.US_ASCII));
	}

	@Test
	void storesPinsOnBothNodesAndLoadsBack() {
		byte[] record = ("{\"resourceType\":\"Observation\",\"id\":\"syn-it-" + System.nanoTime()
				+ "\",\"note\":\"synthetic\"}").getBytes(StandardCharsets.UTF_8);

		StoredVersion stored = pipeline.store(PipelineFixture.PATIENT, record, "Observation", "map-v1", null);

		assertThat(objects.isPinnedOnBothNodes(cidOf(stored))).isTrue();
		assertThat(pipeline.load(stored.versionId()).plaintext()).isEqualTo(record);
	}

	@Test
	void aCorrectionIsANewPinnedObject() {
		StoredVersion original = pipeline.store(PipelineFixture.PATIENT,
				("{\"v\":1,\"n\":" + System.nanoTime() + "}").getBytes(StandardCharsets.UTF_8), "Condition", "map-v1", null);
		StoredVersion correction = pipeline.store(PipelineFixture.PATIENT,
				("{\"v\":2,\"n\":" + System.nanoTime() + "}").getBytes(StandardCharsets.UTF_8), "Condition", "map-v1",
				original.versionId());

		assertThat(cidOf(correction)).isNotEqualTo(cidOf(original));
		assertThat(objects.isPinnedOnBothNodes(cidOf(original))).isTrue();
		assertThat(objects.isPinnedOnBothNodes(cidOf(correction))).isTrue();
	}

	@Test
	void anotherObjectBehindTheManifestCidIsRejected() {
		StoredVersion target = pipeline.store(PipelineFixture.PATIENT,
				("{\"t\":" + System.nanoTime() + "}").getBytes(StandardCharsets.UTF_8), "Observation", "map-v1", null);
		StoredVersion other = pipeline.store(PipelineFixture.PATIENT,
				("{\"o\":" + System.nanoTime() + "}").getBytes(StandardCharsets.UTF_8), "Observation", "map-v1", null);
		byte[] resealed = keys.sealField(StoragePipeline.CID_FIELD, target.versionId(),
				cidOf(other).value().getBytes(StandardCharsets.US_ASCII));
		JdbcClient.create(db).sql("UPDATE storage_manifest SET cid_encrypted = :c WHERE version_id = :id")
				.param("c", resealed).param("id", target.versionId().toBytes()).update();

		assertThatThrownBy(() -> pipeline.load(target.versionId())).isInstanceOf(IntegrityException.class)
				.hasMessageContaining("digest");
	}
}
