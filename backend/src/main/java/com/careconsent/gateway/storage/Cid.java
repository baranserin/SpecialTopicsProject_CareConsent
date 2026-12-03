package com.careconsent.gateway.storage;

import java.util.regex.Pattern;

/**
 * An IPFS content identifier of a stored envelope.
 *
 * <p>CIDs are not public data in CareConsent (decision D9): they never go on chain, into API
 * responses or into logs. {@link #toString()} therefore prints a placeholder; the real value is only
 * available through {@link #value()} for the IPFS client and the protected manifest.
 */
public final class Cid {

	/** CIDv1 in base32 (multibase prefix "b"), as returned with {@code cid-version=1}. */
	private static final Pattern CID_V1 = Pattern.compile("b[a-z2-7]{50,100}");

	/** CIDv0: base58btc SHA-256 multihash. Accepted when reading, never produced by the gateway. */
	private static final Pattern CID_V0 = Pattern.compile("Qm[1-9A-HJ-NP-Za-km-z]{44}");

	private final String value;

	private Cid(String value) {
		this.value = value;
	}

	public static Cid of(String value) {
		if (value == null || !(CID_V1.matcher(value).matches() || CID_V0.matcher(value).matches())) {
			throw new IllegalArgumentException("not a supported CID");
		}
		return new Cid(value);
	}

	/** The raw CID. Only for the IPFS client and the encrypted manifest column; never log or return it. */
	public String value() {
		return value;
	}

	@Override
	public boolean equals(Object obj) {
		return obj instanceof Cid other && value.equals(other.value);
	}

	@Override
	public int hashCode() {
		return value.hashCode();
	}

	@Override
	public String toString() {
		return "<cid>";
	}
}
