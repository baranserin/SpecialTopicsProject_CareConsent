package com.careconsent.gateway.ids;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.NullSource;

class Bytes32Test {

	private static final String HEX = "0x" + "1234abcd" + "ef".repeat(28);

	@Test
	void hexRoundTripIsLowercase() {
		Bytes32 value = Bytes32.fromHex(HEX.toUpperCase().replace("0X", "0x"));
		assertThat(value.toHex()).isEqualTo(HEX);
		assertThat(Bytes32.of(value.toBytes())).isEqualTo(value);
	}

	static Stream<String> malformedHex() {
		return Stream.of("", "0x", "1234", "0x1234", "1234abcd" + "ef".repeat(28) + "00",
				"0x" + "zz".repeat(32), "0x" + "00".repeat(33), " 0x" + "00".repeat(31) + "0");
	}

	@ParameterizedTest
	@NullSource
	@MethodSource("malformedHex")
	void rejectsMalformedHex(String hex) {
		assertThatThrownBy(() -> Bytes32.fromHex(hex)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void rejectsWrongLengthBytes() {
		assertThatThrownBy(() -> Bytes32.of(new byte[31])).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> Bytes32.of(new byte[33])).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> Bytes32.of(null)).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void isDefensivelyCopied() {
		byte[] raw = Bytes32.fromHex(HEX).toBytes();
		Bytes32 value = Bytes32.of(raw);
		raw[0] = 0;
		value.toBytes()[1] = 0;
		assertThat(value.toHex()).isEqualTo(HEX);
	}

	@Test
	void zeroIsTheReservedSentinel() {
		assertThat(Bytes32.ZERO.isZero()).isTrue();
		assertThat(Bytes32.fromHex(HEX).isZero()).isFalse();
		assertThatThrownBy(Bytes32.ZERO::requireNonZero).isInstanceOf(IllegalArgumentException.class);
	}

	@Test
	void ordersAsUnsignedUint256() {
		Bytes32 low = Bytes32.fromHex("0x7f" + "ff".repeat(31));
		Bytes32 high = Bytes32.fromHex("0x80" + "00".repeat(31));
		assertThat(low).isLessThan(high);
		assertThat(Bytes32.ZERO).isLessThan(low);
	}

	@Test
	void toStringIsShortenedForLogs() {
		assertThat(Bytes32.fromHex(HEX).toString()).isEqualTo("0x1234abcd…");
	}
}
