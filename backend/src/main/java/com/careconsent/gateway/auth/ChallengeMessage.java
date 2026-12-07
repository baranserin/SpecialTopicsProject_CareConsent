package com.careconsent.gateway.auth;

import java.net.URI;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;

import org.web3j.crypto.Keys;

import com.careconsent.gateway.ids.EvmAddress;

/**
 * The EIP-4361 (Sign-In with Ethereum) style text a wallet signs to sign in.
 *
 * <p>The text is built exactly like {@code buildChallengeMessage} in {@code frontend/src/wallet/wallet.ts},
 * so the person sees the same wording whether the browser mock or the gateway issued the challenge.
 * It binds the signature to the relying site (domain and URI), the account, the chain, a single-use nonce
 * and a short expiry (NFR-03). Timestamps use JavaScript's {@code Date.toISOString()} form (UTC, always
 * three fraction digits).
 */
public final class ChallengeMessage {

	static final String STATEMENT = "Sign in to CareConsent. This signature only proves that you control this wallet. "
			+ "It does not send a transaction, grant access or share any health data.";

	private static final DateTimeFormatter JS_ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'")
			.withZone(ZoneOffset.UTC);

	private ChallengeMessage() {
	}

	/**
	 * @param origin the relying site's origin, e.g. {@code http://localhost:5173} ({@code URI:} line);
	 *        the {@code domain} is its host and port, like {@code window.location.host}
	 */
	public static String build(URI origin, EvmAddress address, long chainId, String nonce, Instant issuedAt,
			Instant expiresAt) {
		return String.join("\n",
				domainOf(origin) + " wants you to sign in with your Ethereum account:",
				checksum(address),
				"",
				STATEMENT,
				"",
				"URI: " + originText(origin),
				"Version: 1",
				"Chain ID: " + chainId,
				"Nonce: " + nonce,
				"Issued At: " + isoTime(issuedAt),
				"Expiration Time: " + isoTime(expiresAt));
	}

	/** {@code host[:port]}, as the browser's {@code location.host} reports it. */
	public static String domainOf(URI origin) {
		return origin.getPort() == -1 ? origin.getHost() : origin.getHost() + ":" + origin.getPort();
	}

	/** {@code scheme://host[:port]}, as the browser's {@code location.origin} reports it. */
	public static String originText(URI origin) {
		return origin.getScheme() + "://" + domainOf(origin);
	}

	/** EIP-55 mixed-case form, the way wallets and ethers' {@code getAddress} print it. */
	public static String checksum(EvmAddress address) {
		return Keys.toChecksumAddress(address.value());
	}

	/** JavaScript {@code Date.toISOString()} form. */
	public static String isoTime(Instant instant) {
		return JS_ISO.format(instant.truncatedTo(ChronoUnit.MILLIS));
	}
}
