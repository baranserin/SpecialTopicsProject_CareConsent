package com.careconsent.gateway.ids;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.HashSet;
import java.util.Set;
import java.util.function.Supplier;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class OpaqueIdsTest {

	/** Same construction as semantic/tools/semref.py: sha256("CareConsent:Version:v1:fixture:" + label). */
	@Test
	void versionIdMatchesTheSharedConstruction() {
		assertThat(OpaqueIds.versionIdFor("fixture:alpha").toHex())
				.isEqualTo("0xf9a071408a3e3958ba6aa840d11d70b2ae10b879e755eeea20af8d7bcaf145b8");
	}

	@Test
	void releaseAndRequestIdsUseTheirOwnDomainPrefixes() {
		String uuid = "00000000-0000-0000-0000-000000000001";
		assertThat(OpaqueIds.releaseIdFor(uuid).toHex())
				.isEqualTo("0x6f3c739fd4cfa8d423ef1ea0b36965330e0a7c8743f0e03ec6ccd18ac746ffda");
		assertThat(OpaqueIds.requestIdFor(uuid).toHex())
				.isEqualTo("0xb126653dc9d8f766b28f891cff749abf18cf3e3ec3c754a20a6e376ee80190be");
		assertThat(OpaqueIds.versionIdFor(uuid)).isNotEqualTo(OpaqueIds.releaseIdFor(uuid));
	}

	static Stream<Arguments> generators() {
		return Stream.of(
				Arguments.of("version", (Supplier<Bytes32>) OpaqueIds::newVersionId),
				Arguments.of("release", (Supplier<Bytes32>) OpaqueIds::newReleaseId),
				Arguments.of("request", (Supplier<Bytes32>) OpaqueIds::newRequestId));
	}

	@ParameterizedTest(name = "{0} ids are 32 non-zero bytes and unique")
	@MethodSource("generators")
	void freshIdsAreWellFormedAndUnique(String kind, Supplier<Bytes32> generator) {
		Set<Bytes32> seen = new HashSet<>();
		for (int i = 0; i < 500; i++) {
			Bytes32 id = generator.get();
			assertThat(id.toBytes()).hasSize(32);
			assertThat(id.isZero()).isFalse();
			assertThat(id.toHex()).matches("0x[0-9a-f]{64}");
			seen.add(id);
		}
		assertThat(seen).hasSize(500);
	}

	@Test
	void idsDoNotCarryTheirInputInPlainText() {
		String label = "fixture:patient-jane-doe";
		Bytes32 id = OpaqueIds.versionIdFor(label);
		String asText = new String(id.toBytes(), java.nio.charset.StandardCharsets.ISO_8859_1);
		assertThat(asText).doesNotContain("jane").doesNotContain("CareConsent");
		assertThat(id.toHex()).doesNotContain("6a616e65"); // "jane" in hex
	}

	@Test
	void rejectsBlankInput() {
		assertThatThrownBy(() -> OpaqueIds.versionIdFor(" ")).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> OpaqueIds.releaseIdFor(null)).isInstanceOf(IllegalArgumentException.class);
	}
}
