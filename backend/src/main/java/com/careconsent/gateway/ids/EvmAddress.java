package com.careconsent.gateway.ids;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * A 20-byte EVM account address ({@code 0x} + 40 hex digits), kept in lowercase so that two
 * spellings of the same account (checksummed or not) compare equal.
 *
 * <p>A wallet address is pseudonymous but still identifies one patient across records, so
 * {@link #toString()} shortens it for logs. Use {@link #value()} where the full address is needed.
 */
public final class EvmAddress {

	private static final Pattern FORMAT = Pattern.compile("0x[0-9a-fA-F]{40}");

	private static final String ZERO = "0x" + "0".repeat(40);

	private final String value;

	private EvmAddress(String value) {
		this.value = value;
	}

	/**
	 * Parses an address. The zero address is rejected: it is never a real record owner.
	 *
	 * @throws IllegalArgumentException if {@code text} is not {@code 0x} followed by 40 hex digits
	 */
	public static EvmAddress of(String text) {
		if (text == null || !FORMAT.matcher(text).matches()) {
			throw new IllegalArgumentException("address must be 0x followed by 40 hex digits");
		}
		String normalized = text.toLowerCase(Locale.ROOT);
		if (ZERO.equals(normalized)) {
			throw new IllegalArgumentException("the zero address is not a valid owner");
		}
		return new EvmAddress(normalized);
	}

	/** Lowercase {@code 0x}-prefixed hex. */
	public String value() {
		return value;
	}

	@Override
	public boolean equals(Object obj) {
		return obj instanceof EvmAddress other && value.equals(other.value);
	}

	@Override
	public int hashCode() {
		return value.hashCode();
	}

	/** Shortened form, safe for logs: {@code 0x3c44cddd…}. */
	@Override
	public String toString() {
		return value.substring(0, 10) + "…";
	}
}
