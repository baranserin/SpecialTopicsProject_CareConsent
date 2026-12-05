package com.careconsent.gateway.auth;

import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import org.web3j.crypto.Credentials;
import org.web3j.crypto.Sign;

import com.careconsent.gateway.ids.EvmAddress;

/**
 * Anvil's public, well-known development accounts (docs/contract-interface.md §6), used here to play the
 * wallet. Their keys exist only in tests; the gateway itself never sees a wallet key.
 */
final class TestWallets {

	static final Credentials ADMIN = Credentials.create("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");

	static final Credentials PATIENT = Credentials.create("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a");

	static final Credentials CLINICIAN = Credentials.create("0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6");

	static final Credentials RESEARCHER = Credentials.create("0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a");

	private TestWallets() {
	}

	static EvmAddress address(Credentials wallet) {
		return EvmAddress.of(wallet.getAddress());
	}

	/** What MetaMask's {@code personal_sign} returns: {@code 0x} + r ‖ s ‖ v (v = 27/28). */
	static String sign(Credentials wallet, String message) {
		Sign.SignatureData sig = Sign.signPrefixedMessage(message.getBytes(StandardCharsets.UTF_8), wallet.getEcKeyPair());
		byte[] out = new byte[65];
		System.arraycopy(sig.getR(), 0, out, 0, 32);
		System.arraycopy(sig.getS(), 0, out, 32, 32);
		out[64] = sig.getV()[0];
		return "0x" + HexFormat.of().formatHex(out);
	}
}
