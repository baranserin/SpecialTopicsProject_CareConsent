package com.careconsent.gateway.access;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.ScopeCommitment;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.records.NotYourVersionException;
import com.careconsent.gateway.storage.PipelineFixture;

class ScopeManifestTest {

	@TempDir
	Path dir;

	PipelineFixture f;

	ScopeManifest scopes;

	Bytes32 v1;

	Bytes32 v2;

	@BeforeEach
	void setUp() throws Exception {
		f = new PipelineFixture(dir.resolve("dev.kek"));
		scopes = new ScopeManifest(f.jdbc, f.keys, f.manifest, f.anchors);
		v1 = store(PipelineFixture.PATIENT);
		v2 = store(PipelineFixture.PATIENT);
	}

	@AfterEach
	void tearDown() {
		f.close();
	}

	Bytes32 store(com.careconsent.gateway.ids.EvmAddress owner) {
		return f.pipeline.store(owner, "{\"synthetic\":true}".getBytes(StandardCharsets.UTF_8), "Observation", "map-v1",
				null).versionId();
	}

	@Test
	void registersTheSortedListUnderTheSameCommitmentTheWalletComputes() {
		Scope scope = scopes.register(PipelineFixture.PATIENT, List.of(v2, v1));

		assertThat(scope.commitment()).isEqualTo(ScopeCommitment.compute(PipelineFixture.PATIENT, List.of(v1, v2)));
		assertThat(scope.versionIds()).isEqualTo(ScopeCommitment.sortedVersionIds(List.of(v1, v2)));
		assertThat(scopes.find(scope.commitment())).contains(scope);
	}

	@Test
	void registeringTheSameListAgainChangesNothing() {
		Scope first = scopes.register(PipelineFixture.PATIENT, List.of(v1, v2));
		Scope again = scopes.register(PipelineFixture.PATIENT, List.of(v2, v1));

		assertThat(again).isEqualTo(first);
		assertThat(f.jdbc.sql("SELECT COUNT(*) FROM scope_manifest").query(Long.class).single()).isOne();
	}

	@Test
	void theListIsStoredOnlySealed() {
		Scope scope = scopes.register(PipelineFixture.PATIENT, List.of(v1, v2));
		byte[] stored = f.jdbc.sql("SELECT version_ids_sealed FROM scope_manifest").query(byte[].class).single();

		assertThat(indexOf(stored, v1.toBytes())).isNegative();
		assertThat(indexOf(stored, v2.toBytes())).isNegative();
		assertThat(scope.versionIds()).hasSize(2);
	}

	@Test
	void anotherPatientsVersionIsDeniedLikeAnUnknownOne() {
		Bytes32 foreign = store(PipelineFixture.OTHER_PATIENT);

		assertThatThrownBy(() -> scopes.register(PipelineFixture.PATIENT, List.of(v1, foreign)))
				.isInstanceOf(NotYourVersionException.class);
		assertThatThrownBy(() -> scopes.register(PipelineFixture.PATIENT, List.of(Bytes32.fromHex("0x" + "ab".repeat(32)))))
				.isInstanceOf(NotYourVersionException.class);
	}

	@Test
	void unregisteredMismatchedAndRetiredVersionsCannotBeShared() {
		f.anchors.unregister(v1);
		assertThatThrownBy(() -> scopes.register(PipelineFixture.PATIENT, List.of(v1)))
				.isInstanceOf(ScopeRejectedException.class).hasMessageContaining("not registered");

		f.anchors.set(v2, new AnchoredVersion(v2, PipelineFixture.PATIENT, Bytes32.fromHex("0x" + "11".repeat(32)),
				Bytes32.ZERO, 1, false));
		assertThatThrownBy(() -> scopes.register(PipelineFixture.PATIENT, List.of(v2)))
				.isInstanceOf(ScopeRejectedException.class).hasMessageContaining("other details");

		Bytes32 v3 = store(PipelineFixture.PATIENT);
		AnchoredVersion live = f.anchors.anchoredVersion(v3).orElseThrow();
		f.anchors.set(v3, new AnchoredVersion(v3, live.owner(), live.ciphertextDigest(), Bytes32.ZERO, 1, true));
		assertThatThrownBy(() -> scopes.register(PipelineFixture.PATIENT, List.of(v3)))
				.isInstanceOf(ScopeRejectedException.class).hasMessageContaining("retired");
	}

	@Test
	void emptyDuplicateAndZeroListsAreInvalid() {
		assertThatThrownBy(() -> scopes.register(PipelineFixture.PATIENT, List.of()))
				.isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> scopes.register(PipelineFixture.PATIENT, List.of(v1, v1)))
				.isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> scopes.register(PipelineFixture.PATIENT, List.of(Bytes32.ZERO)))
				.isInstanceOf(ValidationFailedException.class);
	}

	@Test
	void aSwappedListIsRefusedEvenWhenSealedCorrectly() {
		Scope scope = scopes.register(PipelineFixture.PATIENT, List.of(v1, v2));
		Bytes32 v3 = store(PipelineFixture.PATIENT);
		// Someone with database and KEK access swaps v2 for v3 but keeps the original commitment (C14).
		byte[] swapped = f.keys.sealField(ScopeManifest.FIELD, scope.commitment(),
				ScopeManifest.encode(ScopeCommitment.sortedVersionIds(List.of(v1, v3))));
		f.jdbc.sql("UPDATE scope_manifest SET version_ids_sealed = :s").param("s", swapped).update();

		assertThatThrownBy(() -> scopes.find(scope.commitment())).isInstanceOf(IntegrityException.class);
	}

	@Test
	void aTamperedSealIsRefused() {
		Scope scope = scopes.register(PipelineFixture.PATIENT, List.of(v1, v2));
		byte[] stored = f.jdbc.sql("SELECT version_ids_sealed FROM scope_manifest").query(byte[].class).single();
		stored[stored.length - 1] ^= 1;
		f.jdbc.sql("UPDATE scope_manifest SET version_ids_sealed = :s").param("s", stored).update();

		assertThatThrownBy(() -> scopes.find(scope.commitment())).isInstanceOf(IntegrityException.class);
	}

	@Test
	void anUnknownCommitmentHasNoScope() {
		assertThat(scopes.find(Bytes32.fromHex("0x" + "cd".repeat(32)))).isEmpty();
	}

	private static int indexOf(byte[] haystack, byte[] needle) {
		outer:
		for (int i = 0; i + needle.length <= haystack.length; i++) {
			for (int j = 0; j < needle.length; j++) {
				if (haystack[i + j] != needle[j]) {
					continue outer;
				}
			}
			return i;
		}
		return -1;
	}
}
