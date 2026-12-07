package com.careconsent.gateway.auth;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.SignatureException;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.regex.Pattern;

import org.web3j.crypto.Keys;
import org.web3j.crypto.Sign;

import com.careconsent.gateway.ids.EvmAddress;

/**
 * Recovers the signing account of an {@code personal_sign} / EIP-191 signature (what MetaMask returns
 * for {@code signer.signMessage}). Only the signature and the public message are needed: the wallet's
 * private key never reaches the gateway (FR-02).
 */
public final class WalletSignatures {

	private static final Pattern SIGNATURE = Pattern.compile("0x[0-9a-fA-F]{130}");

	/** Signatures with {@code s} above n/2 are malleable twins of a valid one; wallets never produce them. */
	private static final BigInteger HALF_CURVE_ORDER = Sign.CURVE_PARAMS.getN().shiftRight(1);

	private WalletSignatures() {
	}

	/**
	 * @param signatureHex {@code 0x} + 65 bytes ({@code r ‖ s ‖ v}, {@code v} = 27/28 or 0/1)
	 * @return the account that signed {@code message}
	 * @throws AuthenticationFailedException if the signature is malformed or recovers no account
	 */
	public static EvmAddress recoverSigner(String message, String signatureHex) {
		if (signatureHex == null || !SIGNATURE.matcher(signatureHex).matches()) {
			throw new AuthenticationFailedException("signature is not 65 hex-encoded bytes");
		}
		byte[] raw = HexFormat.of().parseHex(signatureHex.substring(2));
		byte[] r = Arrays.copyOfRange(raw, 0, 32);
		byte[] s = Arrays.copyOfRange(raw, 32, 64);
		int v = raw[64] & 0xff;
		if (v == 0 || v == 1) {
			v += 27;
		}
		if (v != 27 && v != 28) {
			throw new AuthenticationFailedException("signature recovery id is invalid");
		}
		BigInteger sValue = new BigInteger(1, s);
		if (sValue.signum() == 0 || sValue.compareTo(HALF_CURVE_ORDER) > 0 || new BigInteger(1, r).signum() == 0) {
			throw new AuthenticationFailedException("signature is not canonical");
		}
		try {
			BigInteger publicKey = Sign.signedPrefixedMessageToKey(message.getBytes(StandardCharsets.UTF_8),
					new Sign.SignatureData((byte) v, r, s));
			return EvmAddress.of("0x" + Keys.getAddress(publicKey));
		}
		catch (SignatureException | RuntimeException ex) {
			throw new AuthenticationFailedException("signature does not recover an account");
		}
	}
}
