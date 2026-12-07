package com.careconsent.gateway.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigInteger;
import java.util.HexFormat;

import org.junit.jupiter.api.Test;
import org.web3j.crypto.Sign;

class WalletSignaturesTest {

	/** ethers v6 {@code Wallet.signMessage} (same code path as MetaMask personal_sign) over the golden message, Anvil #2. */
	static final String ETHERS_SIGNATURE = "0x45b4d8272c092cd2b94759ebeff5e646efbd602eeecb9f0a52b5c3b705312515"
			+ "34827c9db76968622c8aaf94cd8e73947a9dbf96595832cca12dd42ecc67a2b21c";

	@Test
	void recoversTheSignerOfAnEthersSignature() {
		assertThat(WalletSignatures.recoverSigner(ChallengeMessageTest.FRONTEND_GOLDEN, ETHERS_SIGNATURE))
				.isEqualTo(TestWallets.address(TestWallets.PATIENT));
	}

	@Test
	void recoversTheSignerOfAWeb3jSignature() {
		String message = "any text";
		assertThat(WalletSignatures.recoverSigner(message, TestWallets.sign(TestWallets.CLINICIAN, message)))
				.isEqualTo(TestWallets.address(TestWallets.CLINICIAN));
	}

	@Test
	void acceptsRecoveryIdsZeroAndOne() {
		String sig = ETHERS_SIGNATURE.substring(0, 130) + "01"; // 0x1c (28) written as 1
		assertThat(WalletSignatures.recoverSigner(ChallengeMessageTest.FRONTEND_GOLDEN, sig))
				.isEqualTo(TestWallets.address(TestWallets.PATIENT));
	}

	@Test
	void aSignatureOverOtherTextRecoversADifferentAccount() {
		assertThat(WalletSignatures.recoverSigner(ChallengeMessageTest.FRONTEND_GOLDEN + " ", ETHERS_SIGNATURE))
				.isNotEqualTo(TestWallets.address(TestWallets.PATIENT));
	}

	@Test
	void alteredSignatureBytesNeverRecoverTheSigner() {
		byte[] raw = HexFormat.of().parseHex(ETHERS_SIGNATURE.substring(2));
		raw[10] ^= 0x01;
		String altered = "0x" + HexFormat.of().formatHex(raw);
		try {
			assertThat(WalletSignatures.recoverSigner(ChallengeMessageTest.FRONTEND_GOLDEN, altered))
					.isNotEqualTo(TestWallets.address(TestWallets.PATIENT));
		}
		catch (AuthenticationFailedException expected) {
			// also acceptable: the altered r is not on the curve
		}
	}

	@Test
	void rejectsMalformedSignatures() {
		String m = ChallengeMessageTest.FRONTEND_GOLDEN;
		assertThatThrownBy(() -> WalletSignatures.recoverSigner(m, null)).isInstanceOf(AuthenticationFailedException.class);
		assertThatThrownBy(() -> WalletSignatures.recoverSigner(m, "0x1234")).isInstanceOf(AuthenticationFailedException.class);
		assertThatThrownBy(() -> WalletSignatures.recoverSigner(m, ETHERS_SIGNATURE.substring(2)))
				.isInstanceOf(AuthenticationFailedException.class);
		assertThatThrownBy(() -> WalletSignatures.recoverSigner(m, ETHERS_SIGNATURE.substring(0, 130) + "1d"))
				.isInstanceOf(AuthenticationFailedException.class);
		assertThatThrownBy(() -> WalletSignatures.recoverSigner(m, "0x" + "00".repeat(64) + "1b"))
				.isInstanceOf(AuthenticationFailedException.class);
	}

	@Test
	void rejectsTheMalleableHighSTwin() {
		byte[] raw = HexFormat.of().parseHex(ETHERS_SIGNATURE.substring(2));
		BigInteger s = new BigInteger(1, java.util.Arrays.copyOfRange(raw, 32, 64));
		byte[] highS = toBytes32(Sign.CURVE_PARAMS.getN().subtract(s));
		System.arraycopy(highS, 0, raw, 32, 32);
		raw[64] = (byte) (raw[64] == 27 ? 28 : 27);
		String twin = "0x" + HexFormat.of().formatHex(raw);

		assertThatThrownBy(() -> WalletSignatures.recoverSigner(ChallengeMessageTest.FRONTEND_GOLDEN, twin))
				.isInstanceOf(AuthenticationFailedException.class);
	}

	private static byte[] toBytes32(BigInteger value) {
		byte[] bytes = value.toByteArray();
		byte[] out = new byte[32];
		int copy = Math.min(bytes.length, 32);
		System.arraycopy(bytes, bytes.length - copy, out, 32 - copy, copy);
		return out;
	}
}
