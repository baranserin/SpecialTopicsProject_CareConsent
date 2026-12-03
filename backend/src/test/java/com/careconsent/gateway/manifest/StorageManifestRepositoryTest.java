package com.careconsent.gateway.manifest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;

import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.ids.OpaqueIds;

class StorageManifestRepositoryTest {

	static final EvmAddress OWNER = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");

	private EmbeddedDatabase db;

	private StorageManifestRepository repository;

	@BeforeEach
	void open() {
		db = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.H2)
				.addScript("schema.sql").build();
		repository = new StorageManifestRepository(JdbcClient.create(db));
	}

	@AfterEach
	void close() {
		db.shutdown();
	}

	static StorageManifestEntry entry(Bytes32 versionId, Bytes32 replaces) {
		return new StorageManifestEntry(versionId, OWNER, "Observation", replaces, new byte[] { 9, 8, 7 },
				new byte[65], Digests.sha256(versionId.toBytes()), "map-v1",
				Instant.now().truncatedTo(ChronoUnit.MICROS), false);
	}

	@Test
	void insertedEntriesReadBackUnchanged() {
		StorageManifestEntry stored = entry(OpaqueIds.newVersionId(), null);
		repository.insert(stored);

		assertThat(repository.findByVersionId(stored.versionId())).contains(stored);
		assertThat(repository.count()).isEqualTo(1);
	}

	@Test
	void unknownVersionsAreAbsent() {
		assertThat(repository.findByVersionId(OpaqueIds.newVersionId())).isEmpty();
	}

	@Test
	void anInitialVersionHasNoPredecessor() {
		StorageManifestEntry stored = entry(OpaqueIds.newVersionId(), Bytes32.ZERO);
		repository.insert(stored);

		StorageManifestEntry read = repository.findByVersionId(stored.versionId()).orElseThrow();
		assertThat(read.isCorrection()).isFalse();
		assertThat(read.replacesVersionId()).isEqualTo(Bytes32.ZERO);
	}

	@Test
	void aCorrectionPointsAtAnExistingPredecessor() {
		StorageManifestEntry original = entry(OpaqueIds.newVersionId(), null);
		repository.insert(original);
		StorageManifestEntry correction = entry(OpaqueIds.newVersionId(), original.versionId());
		repository.insert(correction);

		assertThat(repository.findByVersionId(correction.versionId()).orElseThrow().replacesVersionId())
				.isEqualTo(original.versionId());
	}

	@Test
	void aCorrectionOfAMissingVersionIsRefused() {
		StorageManifestEntry orphan = entry(OpaqueIds.newVersionId(), OpaqueIds.newVersionId());
		assertThatThrownBy(() -> repository.insert(orphan)).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void aVersionIdCannotBeStoredTwice() {
		StorageManifestEntry stored = entry(OpaqueIds.newVersionId(), null);
		repository.insert(stored);
		assertThatThrownBy(() -> repository.insert(stored)).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void entriesNeverPrintTheCidOrKey() {
		StorageManifestEntry stored = entry(OpaqueIds.newVersionId(), null);
		assertThat(stored.toString()).doesNotContain("cidEncrypted").doesNotContain("wrappedKey")
				.doesNotContain(stored.versionId().toHex());
	}
}
