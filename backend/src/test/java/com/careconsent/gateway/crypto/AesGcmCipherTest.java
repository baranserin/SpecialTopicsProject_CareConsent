package com.careconsent.gateway.crypto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Arrays;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.OpaqueIds;

class AesGcmCipherTest {

	private static final SecureRandom RANDOM = new SecureRandom();

	private final AesGcmCipher cipher = new AesGcmCipher();

	private static final byte[] SYNTHETIC_RECORD = """
			{"mappingVersion":"v1","fhirResource":{"resourceType":"Observation","code":"synthetic-hba1c",\
			"valueQuantity":{"value":6.1,"unit":"%"}},"rdfTurtle":"<urn:x> a <urn:Obs> ."}"""
			.getBytes(StandardCharsets.UTF_8);

	@ParameterizedTest(name = "round trip of {0} bytes")
	@ValueSource(ints = { 0, 1, 15, 16, 17, 1024, 65_537, 1_048_576 })
	void roundTripsPayloadsOfAnySize(int size) {
		byte[] plaintext = new byte[size];
		RANDOM.nextBytes(plaintext);
		Bytes32 versionId = OpaqueIds.newVersionId();

		try (DataKey key = DataKey.generate(RANDOM)) {
			byte[] envelope = cipher.encryptEnvelope(key, versionId, plaintext);

			assertThat(envelope).hasSize(size + EnvelopeCodec.OVERHEAD);
			assertThat(cipher.decryptEnvelope(key, versionId, envelope)).isEqualTo(plaintext);
		}
	}

	/** FR-15: encrypting the same content twice yields unrelated envelopes. */
	@Test
	void sameRecordTwiceGivesDifferentNonceKeyAndDigest() {
		byte[] first;
		byte[] second;
		byte[] firstKey;
		byte[] secondKey;
		try (DataKey a = DataKey.generate(RANDOM); DataKey b = DataKey.generate(RANDOM)) {
			first = cipher.encryptEnvelope(a, OpaqueIds.newVersionId(), SYNTHETIC_RECORD);
			second = cipher.encryptEnvelope(b, OpaqueIds.newVersionId(), SYNTHETIC_RECORD);
			firstKey = a.copyMaterial();
			secondKey = b.copyMaterial();
		}

		assertThat(firstKey).isNotEqualTo(secondKey);
		assertThat(EnvelopeCodec.decode(first).nonce()).isNotEqualTo(EnvelopeCodec.decode(second).nonce());
		assertThat(first).isNotEqualTo(second);
		assertThat(Digests.sha256(first)).isNotEqualTo(Digests.sha256(second));
	}

	@Test
	void evenTheSameKeyNeverReusesANonce() {
		Bytes32 versionId = OpaqueIds.newVersionId();
		try (DataKey key = DataKey.generate(RANDOM)) {
			byte[] first = cipher.encryptEnvelope(key, versionId, SYNTHETIC_RECORD);
			byte[] second = cipher.encryptEnvelope(key, versionId, SYNTHETIC_RECORD);
			assertThat(EnvelopeCodec.decode(first).nonce()).isNotEqualTo(EnvelopeCodec.decode(second).nonce());
			assertThat(Digests.sha256(first)).isNotEqualTo(Digests.sha256(second));
		}
	}

	@Test
	void envelopeDoesNotContainThePlaintext() {
		try (DataKey key = DataKey.generate(RANDOM)) {
			byte[] envelope = cipher.encryptEnvelope(key, OpaqueIds.newVersionId(), SYNTHETIC_RECORD);
			String asText = new String(envelope, StandardCharsets.ISO_8859_1);
			assertThat(asText).doesNotContain("synthetic-hba1c").doesNotContain("Observation");
		}
	}

	@Test
	void refusesTheZeroVersionIdAsAad() {
		try (DataKey key = DataKey.generate(RANDOM)) {
			assertThatThrownBy(() -> cipher.encryptEnvelope(key, Bytes32.ZERO, SYNTHETIC_RECORD))
					.isInstanceOf(IllegalArgumentException.class);
			assertThatThrownBy(() -> cipher.encryptEnvelope(key, null, SYNTHETIC_RECORD))
					.isInstanceOf(IllegalArgumentException.class);
		}
	}

	@Test
	void closedKeysAreZeroedAndUnusable() {
		DataKey key = DataKey.generate(RANDOM);
		byte[] before = key.copyMaterial();
		key.close();

		assertThat(key.isDestroyed()).isTrue();
		assertThat(before).isNotEqualTo(new byte[DataKey.LENGTH]);
		assertThatThrownBy(key::copyMaterial).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> cipher.encryptEnvelope(key, OpaqueIds.newVersionId(), SYNTHETIC_RECORD))
				.isInstanceOf(IllegalStateException.class);
		Arrays.fill(before, (byte) 0);
	}

	@Test
	void keysNeverAppearInToString() {
		try (DataKey key = DataKey.generate(RANDOM)) {
			assertThat(key.toString()).isEqualTo("DataKey[<redacted>]");
		}
		assertThatThrownBy(() -> DataKey.copyOf(new byte[16])).isInstanceOf(IllegalArgumentException.class);
	}
}
