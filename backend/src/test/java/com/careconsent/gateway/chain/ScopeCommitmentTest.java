package com.careconsent.gateway.chain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.api.Test;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * Cross-implementation test vectors for {@code scopeCommitment}.
 *
 * <p>The expected values were computed once with the frontend's own
 * {@code computeScopeCommitment} ({@code frontend/src/types/models.ts}, ethers 6, run with Node 24),
 * and two of them were checked again with Foundry:
 * {@code cast keccak $(cast abi-encode "f(address,bytes32[])" <patient> "[<sorted ids>]")}.
 * Version ids are {@code sha256("CareConsent:Version:v1:" + uuid)} for the fixed UUIDs
 * {@code 00000000-0000-4000-8000-00000000000N}. If the frontend or the contract rule changes, these
 * vectors must be regenerated on both sides.
 */
class ScopeCommitmentTest {

	static final EvmAddress PATIENT = EvmAddress.of("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");

	static final EvmAddress OTHER_PATIENT = EvmAddress.of("0x90F79bf6EB2c4f870365E785982E1f101E93b906");

	static final Bytes32 V1 = Bytes32.fromHex("0x7f7cabe47b08d133d8f5145f9890ed7cbcb085b646df5507158d3c5cb06049d1");

	static final Bytes32 V2 = Bytes32.fromHex("0xb776ec632c6a0c93b267fda799fc22148582bd09bf407e38c81f554dd3cd5bef");

	static final Bytes32 V3 = Bytes32.fromHex("0x1bb549587677ba638ce84091792b3e839c24ac67a1e1a1430eaea3c35a45aadb");

	static final Bytes32 HIGH = Bytes32.fromHex("0x" + "ff".repeat(32));

	static final Bytes32 LOW = Bytes32.fromHex("0x" + "00".repeat(31) + "01");

	record Vector(String name, EvmAddress patient, List<Bytes32> versionIds, String commitment) {

		@Override
		public String toString() {
			return name;
		}
	}

	static List<Vector> frontendVectors() {
		return List.of(
				new Vector("single version", PATIENT, List.of(V1),
						"0xc2ed080f2dc724345e4ab28e0c2f65135456692690e945c1ac573d9965eb21b0"),
				new Vector("three versions given unsorted", PATIENT, List.of(V3, V1, V2),
						"0xb7768bc35b6d36033de377025102b39921c8b03ee5f18ae7cde1564d301624bb"),
				new Vector("unsigned order: 0xff… sorts after 0x00…01", PATIENT, List.of(HIGH, V2, LOW),
						"0x25f53fb84dcd5e917293a7c969432533033a8e2bfe280f69ba4e06ca00f0e020"),
				new Vector("same versions, other patient", OTHER_PATIENT, List.of(V3, V1, V2),
						"0x6239525002a6f0983e946009c0f6c6023a001c693df232e83701712a1d8ffa44"));
	}

	@ParameterizedTest
	@MethodSource("frontendVectors")
	void matchesTheFrontendEncoding(Vector vector) {
		assertThat(ScopeCommitment.compute(vector.patient(), vector.versionIds()).toHex()).isEqualTo(vector.commitment());
	}

	@Test
	void orderOfTheInputDoesNotMatter() {
		Bytes32 a = ScopeCommitment.compute(PATIENT, List.of(V1, V2, V3));
		Bytes32 b = ScopeCommitment.compute(PATIENT, List.of(V3, V2, V1));
		assertThat(a).isEqualTo(b);
		assertThat(ScopeCommitment.sortedVersionIds(List.of(HIGH, V2, LOW))).containsExactly(LOW, V2, HIGH);
	}

	@Test
	void theAddressSpellingDoesNotMatter() {
		EvmAddress lower = EvmAddress.of(PATIENT.value().toLowerCase());
		assertThat(ScopeCommitment.compute(lower, List.of(V1))).isEqualTo(ScopeCommitment.compute(PATIENT, List.of(V1)));
	}

	@Test
	void rejectsWhatTheFrontendRejects() {
		assertThatThrownBy(() -> ScopeCommitment.compute(PATIENT, List.of())).isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> ScopeCommitment.compute(PATIENT, List.of(V1, Bytes32.ZERO)))
				.isInstanceOf(ValidationFailedException.class);
		assertThatThrownBy(() -> ScopeCommitment.compute(PATIENT, List.of(V1, V2, Bytes32.fromHex(V1.toHex().toUpperCase().replace("0X", "0x")))))
				.isInstanceOf(ValidationFailedException.class).hasMessageContaining("twice");
		assertThatThrownBy(() -> ScopeCommitment.compute(null, List.of(V1))).isInstanceOf(ValidationFailedException.class);
	}
}
