package com.careconsent.gateway.ids;

import java.util.Arrays;
import java.util.HexFormat;

import com.careconsent.gateway.logging.Redact;

/**
 * An immutable 32-byte value: the shape of every identifier, digest and commitment the gateway
 * exchanges with the contracts ({@code bytes32}, {@code 0x} + 64 hex digits in JSON and Java).
 *
 * <p>Ordering is unsigned big-endian, i.e. the same as comparing the values as uint256. That is the
 * order {@code scopeCommitment} requires for its sorted {@code versionId[]} (contract-interface.md §3.1).
 *
 * <p>{@link #toString()} is safe to log: it shows only the first 8 hex digits.
 */
public final class Bytes32 implements Comparable<Bytes32> {

	public static final int LENGTH = 32;

	/** {@code bytes32(0)}: reserved as an invalid sentinel, except as "no predecessor" in {@code replacesVersionId}. */
	public static final Bytes32 ZERO = new Bytes32(new byte[LENGTH]);

	private static final HexFormat HEX = HexFormat.of();

	private final byte[] value;

	private Bytes32(byte[] value) {
		this.value = value;
	}

	/** Copies {@code bytes}, which must be exactly 32 bytes long. */
	public static Bytes32 of(byte[] bytes) {
		if (bytes == null || bytes.length != LENGTH) {
			throw new IllegalArgumentException("bytes32 must be exactly 32 bytes");
		}
		return new Bytes32(bytes.clone());
	}

	/** Parses {@code 0x} followed by exactly 64 hex digits (either case). */
	public static Bytes32 fromHex(String hex) {
		if (hex == null || hex.length() != 2 + 2 * LENGTH || !hex.startsWith("0x")) {
			throw new IllegalArgumentException("bytes32 must be 0x followed by 64 hex digits");
		}
		try {
			return new Bytes32(HEX.parseHex(hex, 2, hex.length()));
		}
		catch (IllegalArgumentException ex) {
			throw new IllegalArgumentException("bytes32 must be 0x followed by 64 hex digits");
		}
	}

	public byte[] toBytes() {
		return value.clone();
	}

	/** Lowercase {@code 0x}-prefixed hex, as used in JSON and in the ABI. */
	public String toHex() {
		return "0x" + HEX.formatHex(value);
	}

	public boolean isZero() {
		for (byte b : value) {
			if (b != 0) {
				return false;
			}
		}
		return true;
	}

	/** Returns this value, or throws if it is the reserved zero sentinel. */
	public Bytes32 requireNonZero() {
		if (isZero()) {
			throw new IllegalArgumentException("bytes32(0) is not a valid identifier");
		}
		return this;
	}

	@Override
	public int compareTo(Bytes32 other) {
		return Arrays.compareUnsigned(value, other.value);
	}

	@Override
	public boolean equals(Object obj) {
		return obj instanceof Bytes32 other && Arrays.equals(value, other.value);
	}

	@Override
	public int hashCode() {
		return Arrays.hashCode(value);
	}

	/** Shortened form, safe for logs: {@code 0x1234abcd…}. Use {@link #toHex()} for the full value. */
	@Override
	public String toString() {
		return Redact.hex8(toHex());
	}
}
