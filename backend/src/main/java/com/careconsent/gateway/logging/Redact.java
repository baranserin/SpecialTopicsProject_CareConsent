package com.careconsent.gateway.logging;

import java.util.regex.Pattern;

/**
 * Helpers that keep sensitive values out of routine application logs (NFR-06).
 *
 * <p>Code should log only what it needs: opaque identifiers shortened with {@link #hex8(String)},
 * never clinical content, keys or raw IPFS CIDs. {@link #scrub(String)} is a last line of defence
 * applied by the logging pattern to every log message, in case something slips through.
 */
public final class Redact {

	/** CIDv0: base58btc multihash starting with "Qm" (46 characters). */
	private static final Pattern CID_V0 = Pattern.compile("\\bQm[1-9A-HJ-NP-Za-km-z]{44}\\b");

	/** CIDv1 in the default base32 encoding ("b" + lowercase base32, e.g. "bafy...", "bafk..."). */
	private static final Pattern CID_V1 = Pattern.compile("\\bb[a-z2-7]{55,}\\b");

	/** 32-byte hex values (identifiers, digests, private keys): keep only the first 8 hex digits. */
	private static final Pattern HEX_32_BYTES = Pattern.compile("\\b0x([0-9a-fA-F]{8})[0-9a-fA-F]{56}\\b");

	public static final String CID_PLACEHOLDER = "<cid>";

	private Redact() {
	}

	/**
	 * Shortens a {@code bytes32} hex value for logging: {@code 0x1234abcd…}. Returns {@code <none>} for
	 * null or blank input and {@code <invalid>} for anything that is not a 0x-prefixed hex string.
	 */
	public static String hex8(String bytes32Hex) {
		if (bytes32Hex == null || bytes32Hex.isBlank()) {
			return "<none>";
		}
		if (!bytes32Hex.startsWith("0x") || bytes32Hex.length() < 10
				|| !bytes32Hex.substring(2).chars().allMatch(c -> Character.digit(c, 16) >= 0)) {
			return "<invalid>";
		}
		return bytes32Hex.substring(0, 10) + "…";
	}

	/**
	 * Masks raw IPFS CIDs and shortens 32-byte hex values found anywhere in {@code text}.
	 */
	public static String scrub(String text) {
		if (text == null || text.isEmpty()) {
			return text;
		}
		String result = CID_V0.matcher(text).replaceAll(CID_PLACEHOLDER);
		result = CID_V1.matcher(result).replaceAll(CID_PLACEHOLDER);
		result = HEX_32_BYTES.matcher(result).replaceAll("0x$1…");
		return result;
	}
}
