package com.careconsent.gateway.crypto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.function.UnaryOperator;
import java.util.stream.IntStream;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import com.careconsent.gateway.config.CareConsentProperties;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.keys.WrappedKey;

/**
 * Every altered envelope, wrong key or wrong version must be rejected with {@link IntegrityException}
 * and no plaintext at all (FR-07 groundwork, NFR-01; Objective O2: 20/20 tampered or wrong-key cases).
 */
class TamperRejectionTest {

	private static final byte[] RECORD = """
			{"mappingVersion":"v1","fhirResource":{"resourceType":"Condition","code":"synthetic-asthma"},\
			"rdfTurtle":"<urn:c> a <urn:Condition> ."}""".getBytes(StandardCharsets.UTF_8);

	private static final int HEADER = EnvelopeCodec.HEADER_LENGTH;

	private static final int NONCE_END = HEADER + SealedPayload.NONCE_LENGTH;

	@TempDir
	Path dir;

	private final AesGcmCipher cipher = new AesGcmCipher();

	private KeyService keys;

	private Bytes32 versionId;

	private DataKey dek;

	private byte[] envelope;

	@BeforeEach
	void encryptOneVersion() {
		keys = new KeyService(new CareConsentProperties(null, null,
				new CareConsentProperties.Keys(dir.resolve("dev.kek").toString(), true), null), cipher);
		versionId = OpaqueIds.newVersionId();
		dek = keys.generateDek();
		envelope = cipher.encryptEnvelope(dek, versionId, RECORD);
	}

	@AfterEach
	void zeroTheKey() {
		dek.close();
	}

	private void assertRejected(DataKey key, Bytes32 version, byte[] candidate) {
		assertThatThrownBy(() -> cipher.decryptEnvelope(key, version, candidate))
				.isInstanceOf(IntegrityException.class)
				.satisfies(ex -> assertThat(ex.getMessage()).doesNotContain("synthetic-asthma"));
	}

	private static byte[] flipBit(byte[] bytes, int index) {
		byte[] copy = bytes.clone();
		copy[index] ^= 0x01;
		return copy;
	}

	static Stream<Arguments> alterations() {
		return Stream.of(
				Arguments.of("magic byte", (UnaryOperator<byte[]>) e -> flipBit(e, 0)),
				Arguments.of("format version", (UnaryOperator<byte[]>) e -> flipBit(e, 4)),
				Arguments.of("first nonce byte", (UnaryOperator<byte[]>) e -> flipBit(e, HEADER)),
				Arguments.of("last nonce byte", (UnaryOperator<byte[]>) e -> flipBit(e, NONCE_END - 1)),
				Arguments.of("first ciphertext byte", (UnaryOperator<byte[]>) e -> flipBit(e, NONCE_END)),
				Arguments.of("middle ciphertext byte", (UnaryOperator<byte[]>) e -> flipBit(e, NONCE_END + 40)),
				Arguments.of("first tag byte", (UnaryOperator<byte[]>) e -> flipBit(e, e.length - 16)),
				Arguments.of("last tag byte", (UnaryOperator<byte[]>) e -> flipBit(e, e.length - 1)),
				Arguments.of("truncated tag", (UnaryOperator<byte[]>) e -> Arrays.copyOf(e, e.length - 1)),
				Arguments.of("tag removed", (UnaryOperator<byte[]>) e -> Arrays.copyOf(e, e.length - 16)),
				Arguments.of("trailing byte appended", (UnaryOperator<byte[]>) e -> Arrays.copyOf(e, e.length + 1)),
				Arguments.of("header only", (UnaryOperator<byte[]>) e -> Arrays.copyOf(e, HEADER)),
				Arguments.of("all zeros", (UnaryOperator<byte[]>) e -> new byte[e.length]),
				Arguments.of("ciphertext bytes swapped", (UnaryOperator<byte[]>) e -> {
					byte[] c = e.clone();
					byte t = c[NONCE_END];
					c[NONCE_END] = c[NONCE_END + 1];
					c[NONCE_END + 1] = t;
					return c;
				}));
	}

	@ParameterizedTest(name = "rejects: {0}")
	@MethodSource("alterations")
	void rejectsAlteredEnvelopes(String what, UnaryOperator<byte[]> alter) {
		byte[] altered = alter.apply(envelope);
		assertThat(altered).isNotEqualTo(envelope);
		assertRejected(dek, versionId, altered);
	}

	@Test
	void rejectsASingleFlippedBitAnywhere() {
		IntStream.range(0, envelope.length).forEach(i -> assertRejected(dek, versionId, flipBit(envelope, i)));
	}

	@Test
	void rejectsTheWrongDek() {
		try (DataKey other = keys.generateDek()) {
			assertRejected(other, versionId, envelope);
		}
	}

	@Test
	void rejectsAnEnvelopeReplayedUnderAnotherVersion() {
		assertRejected(dek, OpaqueIds.newVersionId(), envelope);
	}

	@Test
	void rejectsSwappedEnvelopesBetweenTwoVersions() {
		Bytes32 otherVersion = OpaqueIds.newVersionId();
		try (DataKey otherDek = keys.generateDek()) {
			byte[] otherEnvelope = cipher.encryptEnvelope(otherDek, otherVersion, RECORD);
			assertRejected(dek, versionId, otherEnvelope);
			assertRejected(otherDek, otherVersion, envelope);
		}
	}

	@Test
	void rejectsTheRightKeyFromTheWrongWrappedKey() {
		Bytes32 otherVersion = OpaqueIds.newVersionId();
		WrappedKey otherWrapped;
		try (DataKey otherDek = keys.generateDek()) {
			otherWrapped = keys.wrap(otherVersion, otherDek);
		}
		try (DataKey unwrapped = keys.unwrap(otherVersion, otherWrapped)) {
			assertRejected(unwrapped, versionId, envelope);
		}
	}

	@Test
	void rejectsAFlippedBitInEveryRegionOfALargeEnvelope() {
		byte[] large = new byte[256 * 1024];
		new SecureRandom().nextBytes(large);
		byte[] big = cipher.encryptEnvelope(dek, versionId, large);
		for (int index : new int[] { HEADER, NONCE_END, NONCE_END + large.length / 2, big.length - 1 }) {
			assertRejected(dek, versionId, flipBit(big, index));
		}
	}

	@Test
	void theUntouchedEnvelopeStillDecryptsThroughTheKeyService() {
		WrappedKey wrapped = keys.wrap(versionId, dek);
		try (DataKey recovered = keys.unwrap(versionId, wrapped)) {
			assertThat(cipher.decryptEnvelope(recovered, versionId, envelope)).isEqualTo(RECORD);
		}
	}
}
