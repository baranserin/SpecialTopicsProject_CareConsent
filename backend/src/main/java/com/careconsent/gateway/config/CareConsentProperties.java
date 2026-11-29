package com.careconsent.gateway.config;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Typed view of the {@code careconsent.*} settings in application.yml.
 *
 * <p>Secret values (the gateway signer key, the KEK path) are bound here but must never be
 * logged; {@link #toString()} of every nested record that carries one redacts it.
 */
@ConfigurationProperties(prefix = "careconsent")
public record CareConsentProperties(Chain chain, Ipfs ipfs, Keys keys, Cors cors) {

	public record Chain(
			String rpcUrl,
			long chainId,
			String recordRegistryAddress,
			String consentManagerAddress,
			String researchSettlementAddress,
			String gatewayPrivateKey) {

		public boolean hasGatewayKey() {
			return gatewayPrivateKey != null && !gatewayPrivateKey.isBlank();
		}

		@Override
		public String toString() {
			return "Chain[rpcUrl=" + rpcUrl + ", chainId=" + chainId
					+ ", recordRegistryAddress=" + recordRegistryAddress
					+ ", consentManagerAddress=" + consentManagerAddress
					+ ", researchSettlementAddress=" + researchSettlementAddress
					+ ", gatewayPrivateKey=" + (hasGatewayKey() ? "<redacted>" : "<unset>") + "]";
		}
	}

	public record Ipfs(String nodeAApiUrl, String nodeBApiUrl) {
	}

	/**
	 * @param kekPath path to the 32-byte key-encryption key file
	 * @param generateIfMissing create a fresh KEK at {@code kekPath} when none exists; enabled only in
	 *        the {@code dev} profile, so a missing KEK anywhere else fails closed
	 */
	public record Keys(String kekPath, boolean generateIfMissing) {

		@Override
		public String toString() {
			return "Keys[kekPath=" + (kekPath == null || kekPath.isBlank() ? "<unset>" : "<set>")
					+ ", generateIfMissing=" + generateIfMissing + "]";
		}
	}

	public record Cors(List<String> allowedOrigins) {
	}
}
