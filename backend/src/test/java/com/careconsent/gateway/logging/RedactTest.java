package com.careconsent.gateway.logging;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class RedactTest {

	private static final String CID_V0 = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";
	private static final String CID_V1 = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
	private static final String BYTES32 = "0x" + "1234abcd" + "ef".repeat(28);

	@Test
	void hex8ShortensBytes32() {
		assertThat(Redact.hex8(BYTES32)).isEqualTo("0x1234abcd…");
	}

	@Test
	void hex8HandlesMissingAndInvalidInput() {
		assertThat(Redact.hex8(null)).isEqualTo("<none>");
		assertThat(Redact.hex8(" ")).isEqualTo("<none>");
		assertThat(Redact.hex8("not-hex")).isEqualTo("<invalid>");
		assertThat(Redact.hex8("0xZZZZZZZZZZ")).isEqualTo("<invalid>");
	}

	@Test
	void scrubMasksCidsAndShortensHex() {
		String message = "pinned " + CID_V0 + " and " + CID_V1 + " for version " + BYTES32;
		String scrubbed = Redact.scrub(message);
		assertThat(scrubbed)
				.doesNotContain(CID_V0)
				.doesNotContain(CID_V1)
				.doesNotContain(BYTES32)
				.isEqualTo("pinned <cid> and <cid> for version 0x1234abcd…");
	}

	@Test
	void scrubLeavesOrdinaryTextAlone() {
		String message = "Started gateway on port 8080 for chain 31337";
		assertThat(Redact.scrub(message)).isEqualTo(message);
		assertThat(Redact.scrub(null)).isNull();
	}
}
