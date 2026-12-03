package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import org.assertj.core.api.AbstractThrowableAssert;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.keys.KeyServiceException;

/**
 * FR-09 / FR-26: every broken link between manifest, key service and IPFS makes {@code load} throw,
 * and no plaintext is returned. Each case stores a version first, damages one thing, then loads.
 */
class StoragePipelineFailClosedTest {

	private static final String SECRET_MARKER = "synthetic-planted-clinical-text";

	private static final byte[] RECORD = ("{\"note\":\"" + SECRET_MARKER + "\"}").getBytes(StandardCharsets.UTF_8);

	@TempDir
	Path dir;

	private PipelineFixture f;

	private StoredVersion stored;

	private String cid;

	@BeforeEach
	void start() throws IOException {
		f = new PipelineFixture(dir.resolve("dev.kek"));
		stored = f.pipeline.store(PipelineFixture.PATIENT, RECORD, "Observation", "map-v1", null);
		cid = f.nodeA.pins.iterator().next();
	}

	@AfterEach
	void stop() {
		f.close();
	}

	private AbstractThrowableAssert<?, ? extends Throwable> assertLoadFails(StoragePipeline pipeline, Bytes32 versionId) {
		return assertThatThrownBy(() -> pipeline.load(versionId))
				.satisfies(ex -> assertThat(String.valueOf(ex.getMessage())).doesNotContain(SECRET_MARKER)
						.doesNotContain(cid));
	}

	private byte[] storedEnvelope() {
		return f.nodeA.local.get(cid).clone();
	}

	private void updateColumn(String column, Object value, Bytes32 versionId) {
		f.jdbc.sql("UPDATE storage_manifest SET " + column + " = :value WHERE version_id = :id")
				.param("value", value).param("id", versionId.toBytes()).update();
	}

	private byte[] column(String column, Bytes32 versionId) {
		return f.jdbc.sql("SELECT " + column + " FROM storage_manifest WHERE version_id = :id")
				.param("id", versionId.toBytes()).query(byte[].class).single();
	}

	@Test
	void aModifiedObjectOnIpfsIsRejectedByTheDigestCheck() {
		byte[] tampered = storedEnvelope();
		tampered[tampered.length - 20] ^= 0x01;
		f.replaceObject(cid, tampered);

		assertLoadFails(f.pipeline, stored.versionId()).isInstanceOf(IntegrityException.class)
				.hasMessageContaining("digest");
	}

	@Test
	void anotherValidEnvelopeServedUnderTheCidIsRejected() {
		f.pipeline.store(PipelineFixture.PATIENT, "{\"other\":1}".getBytes(StandardCharsets.UTF_8), "Observation",
				"map-v1", null);
		String otherCid = f.nodeA.pins.stream().filter(c -> !c.equals(cid)).findFirst().orElseThrow();
		f.replaceObject(cid, f.nodeA.local.get(otherCid));

		assertLoadFails(f.pipeline, stored.versionId()).isInstanceOf(IntegrityException.class)
				.hasMessageContaining("digest");
	}

	@Test
	void aTamperedObjectWithAMatchingManifestDigestStillFailsAuthentication() {
		byte[] tampered = storedEnvelope();
		tampered[tampered.length - 20] ^= 0x01;
		f.replaceObject(cid, tampered);
		updateColumn("ciphertext_digest", Digests.sha256(tampered).toBytes(), stored.versionId());

		assertLoadFails(f.pipeline, stored.versionId()).isInstanceOf(IntegrityException.class)
				.hasMessageContaining("authentication failed");
	}

	@Test
	void aWrappedKeyFromAnotherVersionIsRejected() {
		StoredVersion other = f.pipeline.store(PipelineFixture.PATIENT, "{\"other\":2}".getBytes(StandardCharsets.UTF_8),
				"Observation", "map-v1", null);
		updateColumn("wrapped_key", column("wrapped_key", other.versionId()), stored.versionId());

		assertLoadFails(f.pipeline, stored.versionId()).isInstanceOf(IntegrityException.class);
	}

	@Test
	void aCorruptedWrappedKeyIsRejected() {
		byte[] wrapped = column("wrapped_key", stored.versionId());
		wrapped[wrapped.length - 1] ^= 0x01;
		updateColumn("wrapped_key", wrapped, stored.versionId());

		assertLoadFails(f.pipeline, stored.versionId()).isInstanceOf(IntegrityException.class);
	}

	@Test
	void aWrappedKeyWithABrokenHeaderIsRejectedBeforeIpfs() {
		byte[] wrapped = column("wrapped_key", stored.versionId());
		wrapped[0] = 'X';
		updateColumn("wrapped_key", wrapped, stored.versionId());
		f.nodeA.calls.clear();

		assertLoadFails(f.pipeline, stored.versionId()).isInstanceOf(IntegrityException.class)
				.hasMessageContaining("CCK1");
		assertThat(f.nodeA.calls).isEmpty();
	}

	@Test
	void aCidMovedFromAnotherRowDoesNotDecrypt() {
		StoredVersion other = f.pipeline.store(PipelineFixture.PATIENT, "{\"other\":3}".getBytes(StandardCharsets.UTF_8),
				"Observation", "map-v1", null);
		updateColumn("cid_encrypted", column("cid_encrypted", other.versionId()), stored.versionId());

		assertLoadFails(f.pipeline, stored.versionId()).isInstanceOf(IntegrityException.class);
	}

	@Test
	void bothNodesDownIsUnavailableNotEmpty() {
		f.nodeA.close();
		f.nodeB.close();

		assertLoadFails(f.pipeline, stored.versionId()).isInstanceOf(StorageUnavailableException.class);
	}

	@Test
	void aMissingKekIsUnavailable() {
		StoragePipeline noKek = new StoragePipeline(PipelineFixture.keyService(dir.resolve("absent.kek"), false),
				f.cipher, f.objects, f.manifest, f.anchors);

		assertLoadFails(noKek, stored.versionId()).isInstanceOf(KeyServiceException.class);
	}

	@Test
	void aDifferentKekCannotOpenTheVersion() throws IOException {
		Path otherKek = dir.resolve("other.kek");
		Files.write(otherKek, new byte[32]);
		StoragePipeline wrongKek = new StoragePipeline(PipelineFixture.keyService(otherKek, false), f.cipher,
				f.objects, f.manifest, f.anchors);

		assertLoadFails(wrongKek, stored.versionId()).isInstanceOf(IntegrityException.class);
	}

	@Test
	void theUndamagedVersionStillLoads() {
		assertThat(f.pipeline.load(stored.versionId()).plaintext()).isEqualTo(RECORD);
	}
}
