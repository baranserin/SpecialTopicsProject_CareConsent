package com.careconsent.gateway.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.time.Instant;

import org.junit.jupiter.api.Test;

import com.careconsent.gateway.ids.EvmAddress;

class ChallengeMessageTest {

	/**
	 * Output of the frontend's {@code buildChallengeMessage} (frontend/src/wallet/wallet.ts), produced once
	 * with Node for these inputs and pasted here verbatim. If the frontend wording changes, regenerate it.
	 */
	static final String FRONTEND_GOLDEN = "localhost:5173 wants you to sign in with your Ethereum account:\n"
			+ "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC\n"
			+ "\n"
			+ "Sign in to CareConsent. This signature only proves that you control this wallet. It does not send a transaction, grant access or share any health data.\n"
			+ "\n"
			+ "URI: http://localhost:5173\n"
			+ "Version: 1\n"
			+ "Chain ID: 31337\n"
			+ "Nonce: 0123456789abcdef0123456789abcdef\n"
			+ "Issued At: 2026-12-05T20:30:00.000Z\n"
			+ "Expiration Time: 2026-12-05T20:35:00.000Z";

	@Test
	void matchesTheFrontendMessageCharacterForCharacter() {
		String message = ChallengeMessage.build(URI.create("http://localhost:5173"),
				EvmAddress.of("0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc"), 31337,
				"0123456789abcdef0123456789abcdef",
				Instant.parse("2026-12-05T20:30:00Z"), Instant.parse("2026-12-05T20:35:00Z"));

		assertThat(message).isEqualTo(FRONTEND_GOLDEN);
	}

	@Test
	void writesTimesLikeJavascriptToIsoString() {
		assertThat(ChallengeMessage.isoTime(Instant.parse("2026-12-05T20:30:00Z"))).isEqualTo("2026-12-05T20:30:00.000Z");
		assertThat(ChallengeMessage.isoTime(Instant.parse("2026-12-05T20:30:00.123456789Z")))
				.isEqualTo("2026-12-05T20:30:00.123Z");
	}

	@Test
	void domainAndOriginFollowTheBrowserLocation() {
		assertThat(ChallengeMessage.domainOf(URI.create("http://localhost:5173"))).isEqualTo("localhost:5173");
		assertThat(ChallengeMessage.domainOf(URI.create("https://care.example"))).isEqualTo("care.example");
		assertThat(ChallengeMessage.originText(URI.create("https://care.example"))).isEqualTo("https://care.example");
	}
}
