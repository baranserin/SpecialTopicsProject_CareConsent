package com.careconsent.gateway.crypto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

class DigestsTest {

	@Test
	void matchesTheFipsTestVectors() {
		assertThat(Digests.sha256Hex("abc".getBytes(StandardCharsets.US_ASCII)))
				.isEqualTo("0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
		assertThat(Digests.sha256Hex(new byte[0]))
				.isEqualTo("0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
	}

	@Test
	void rejectsNull() {
		assertThatThrownBy(() -> Digests.sha256(null)).isInstanceOf(IllegalArgumentException.class);
	}
}
