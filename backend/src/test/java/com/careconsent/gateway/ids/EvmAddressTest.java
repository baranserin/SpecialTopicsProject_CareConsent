package com.careconsent.gateway.ids;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class EvmAddressTest {

	/** Anvil account #2, a public development address. */
	private static final String CHECKSUMMED = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";

	@Test
	void normalisesToLowercase() {
		EvmAddress address = EvmAddress.of(CHECKSUMMED);
		assertThat(address.value()).isEqualTo(CHECKSUMMED.toLowerCase());
		assertThat(address).isEqualTo(EvmAddress.of(CHECKSUMMED.toLowerCase()));
	}

	@Test
	void toStringShowsOnlyAPrefix() {
		assertThat(EvmAddress.of(CHECKSUMMED).toString()).isEqualTo("0x3c44cddd…");
	}

	@ParameterizedTest
	@NullSource
	@ValueSource(strings = { "", "3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293B",
			"0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BCC", "0xZZ44CdDdB6a900fa2b585dd299e03d12FA4293BC",
			"0x0000000000000000000000000000000000000000" })
	void rejectsMalformedAndZeroAddresses(String text) {
		assertThatThrownBy(() -> EvmAddress.of(text)).isInstanceOf(IllegalArgumentException.class);
	}
}
