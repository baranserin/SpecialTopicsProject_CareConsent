package com.careconsent.gateway.keys;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.crypto.AesGcmCipher;
import com.careconsent.gateway.crypto.DataKey;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.OpaqueIds;

class KeyServiceTest {

	@TempDir
	Path dir;

	private final AesGcmCipher cipher = new AesGcmCipher();

	private KeyService service(Path kek, boolean generate) {
		return new KeyService(new CareConsentProperties.Keys(kek.toString(), generate), cipher);
	}

	@Test
	void devModeCreatesA32ByteKekOnFirstUse() throws IOException {
		Path kek = dir.resolve("nested/dev.kek");
		KeyService keys = service(kek, true);
		assertThat(kek).doesNotExist();

		try (DataKey dek = keys.generateDek()) {
			keys.wrap(OpaqueIds.newVersionId(), dek);
		}

		assertThat(kek).exists();
		assertThat(Files.size(kek)).isEqualTo(32);
	}

	@Test
	void wrapAndUnwrapRecoverTheSameDek() {
		KeyService keys = service(dir.resolve("dev.kek"), true);
		Bytes32 versionId = OpaqueIds.newVersionId();

		try (DataKey dek = keys.generateDek()) {
			WrappedKey wrapped = keys.wrap(versionId, dek);
			assertThat(wrapped.toBytes()).hasSize(WrappedKey.LENGTH);
			try (DataKey recovered = keys.unwrap(versionId, WrappedKey.fromBase64(wrapped.toBase64()))) {
				assertThat(recovered.copyMaterial()).isEqualTo(dek.copyMaterial());
			}
		}
	}

	@Test
	void theKekSurvivesARestart() {
		Path kek = dir.resolve("dev.kek");
		Bytes32 versionId = OpaqueIds.newVersionId();
		WrappedKey wrapped;
		byte[] original;
		try (DataKey dek = service(kek, true).generateDek()) {
			wrapped = service(kek, true).wrap(versionId, dek);
			original = dek.copyMaterial();
		}

		KeyService afterRestart = service(kek, false);
		try (DataKey recovered = afterRestart.unwrap(versionId, wrapped)) {
			assertThat(recovered.copyMaterial()).isEqualTo(original);
		}
	}

	@Test
	void everyVersionGetsAFreshDek() {
		KeyService keys = service(dir.resolve("dev.kek"), true);
		try (DataKey a = keys.generateDek(); DataKey b = keys.generateDek()) {
			assertThat(a.copyMaterial()).isNotEqualTo(b.copyMaterial());
		}
	}

	@Test
	void aWrappedKeyOnlyUnwrapsForItsOwnVersion() {
		KeyService keys = service(dir.resolve("dev.kek"), true);
		try (DataKey dek = keys.generateDek()) {
			WrappedKey wrapped = keys.wrap(OpaqueIds.newVersionId(), dek);
			assertThatThrownBy(() -> keys.unwrap(OpaqueIds.newVersionId(), wrapped))
					.isInstanceOf(IntegrityException.class);
		}
	}

	@Test
	void deriveHmacIsDeterministicDomainSeparatedAndKeyedByKek() {
		KeyService a = service(dir.resolve("a.kek"), true);
		KeyService b = service(dir.resolve("b.kek"), true);
		byte[] msg = "owner|bundle".getBytes(StandardCharsets.UTF_8);

		Bytes32 first = a.deriveHmac("import-batch", msg);
		Bytes32 repeat = a.deriveHmac("import-batch", msg);
		Bytes32 otherDomain = a.deriveHmac("other-domain", msg);
		Bytes32 otherKek = b.deriveHmac("import-batch", msg);

		assertThat(repeat).isEqualTo(first);
		assertThat(otherDomain).isNotEqualTo(first);
		assertThat(otherKek).isNotEqualTo(first);

		KeyService missing = service(dir.resolve("absent.kek"), false);
		assertThatThrownBy(() -> missing.deriveHmac("import-batch", msg))
				.isInstanceOf(KeyServiceException.class);
	}

	@Test
	void anotherKekCannotUnwrap() {
		Bytes32 versionId = OpaqueIds.newVersionId();
		WrappedKey wrapped;
		try (DataKey dek = DataKey.generate(new java.security.SecureRandom())) {
			wrapped = service(dir.resolve("a.kek"), true).wrap(versionId, dek);
		}
		assertThatThrownBy(() -> service(dir.resolve("b.kek"), true).unwrap(versionId, wrapped))
				.isInstanceOf(IntegrityException.class);
	}

	@Test
	void tamperedWrappedKeysAreRejected() {
		KeyService keys = service(dir.resolve("dev.kek"), true);
		Bytes32 versionId = OpaqueIds.newVersionId();
		byte[] bytes;
		try (DataKey dek = keys.generateDek()) {
			bytes = keys.wrap(versionId, dek).toBytes();
		}
		for (int i = 0; i < bytes.length; i++) {
			byte[] altered = bytes.clone();
			altered[i] ^= 0x01;
			assertThatThrownBy(() -> keys.unwrap(versionId, WrappedKey.fromBytes(altered)))
					.as("flipped bit in byte %d", i)
					.isInstanceOf(IntegrityException.class);
		}
		assertThatThrownBy(() -> WrappedKey.fromBytes(new byte[WrappedKey.LENGTH - 1]))
				.isInstanceOf(IntegrityException.class);
		assertThatThrownBy(() -> WrappedKey.fromBase64("not base64!"))
				.isInstanceOf(IntegrityException.class);
	}

	@Test
	void outsideDevAMissingKekFailsClosed() {
		Path kek = dir.resolve("missing.kek");
		KeyService keys = service(kek, false);
		try (DataKey dek = keys.generateDek()) {
			assertThatThrownBy(() -> keys.wrap(OpaqueIds.newVersionId(), dek))
					.isInstanceOf(KeyServiceException.class)
					.hasMessageNotContaining(dir.toString());
		}
		assertThat(kek).doesNotExist();
	}

	@Test
	void anUnconfiguredKekPathFailsClosed() {
		KeyService keys = new KeyService(new CareConsentProperties.Keys(" ", true), cipher);
		try (DataKey dek = keys.generateDek()) {
			assertThatThrownBy(() -> keys.wrap(OpaqueIds.newVersionId(), dek))
					.isInstanceOf(KeyServiceException.class);
		}
	}

	@Test
	void aKekFileOfTheWrongSizeIsRefused() throws IOException {
		Path kek = dir.resolve("short.kek");
		Files.write(kek, "too short".getBytes(StandardCharsets.US_ASCII));
		KeyService keys = service(kek, true);
		try (DataKey dek = keys.generateDek()) {
			assertThatThrownBy(() -> keys.wrap(OpaqueIds.newVersionId(), dek))
					.isInstanceOf(KeyServiceException.class)
					.hasMessageContaining("32 bytes");
		}
	}

	@Test
	void sealedFieldsOpenOnlyForTheirFieldAndVersion() {
		KeyService keys = service(dir.resolve("dev.kek"), true);
		Bytes32 versionId = OpaqueIds.newVersionId();
		byte[] value = "bafkreisyntheticcidvalueforthetestonly".getBytes(StandardCharsets.US_ASCII);

		byte[] sealed = keys.sealField("cid", versionId, value);

		assertThat(sealed).hasSize(12 + value.length + 16);
		assertThat(new String(sealed, StandardCharsets.ISO_8859_1)).doesNotContain("bafkrei");
		assertThat(keys.openField("cid", versionId, sealed)).isEqualTo(value);
		assertThatThrownBy(() -> keys.openField("cid", OpaqueIds.newVersionId(), sealed))
				.isInstanceOf(IntegrityException.class);
		assertThatThrownBy(() -> keys.openField("other", versionId, sealed))
				.isInstanceOf(IntegrityException.class);
	}

	@Test
	void sealedFieldsRejectTamperingAndTruncation() {
		KeyService keys = service(dir.resolve("dev.kek"), true);
		Bytes32 versionId = OpaqueIds.newVersionId();
		byte[] sealed = keys.sealField("cid", versionId, new byte[] { 1, 2, 3 });
		sealed[sealed.length - 1] ^= 0x01;

		assertThatThrownBy(() -> keys.openField("cid", versionId, sealed)).isInstanceOf(IntegrityException.class);
		assertThatThrownBy(() -> keys.openField("cid", versionId, new byte[10])).isInstanceOf(IntegrityException.class);
	}

	@Test
	void aWrappedKeyCannotBeOpenedAsAField() {
		KeyService keys = service(dir.resolve("dev.kek"), true);
		Bytes32 versionId = OpaqueIds.newVersionId();
		try (DataKey dek = keys.generateDek()) {
			byte[] wrapped = keys.wrap(versionId, dek).toBytes();
			byte[] withoutHeader = java.util.Arrays.copyOfRange(wrapped, 5, wrapped.length);
			assertThatThrownBy(() -> keys.openField("cid", versionId, withoutHeader))
					.isInstanceOf(IntegrityException.class);
		}
	}

	@Test
	void keyObjectsNeverPrintTheirBytes() {
		KeyService keys = service(dir.resolve("dev.kek"), true);
		try (DataKey dek = keys.generateDek()) {
			assertThat(keys.wrap(OpaqueIds.newVersionId(), dek).toString()).isEqualTo("WrappedKey[<redacted>]");
		}
	}
}
