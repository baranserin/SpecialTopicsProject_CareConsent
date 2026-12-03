package com.careconsent.gateway.config;

import java.time.Duration;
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

	/**
	 * @param rpcUrl JSON-RPC endpoint of the EVM node (Anvil in development)
	 * @param chainId the only chain id the gateway accepts; any other answer from the node fails closed
	 * @param gatewayPrivateKey key of the allowlisted gateway signer; the only private key the gateway holds
	 * @param requestTimeout upper bound for one JSON-RPC call
	 * @param receiptTimeout how long a sent transaction may take to be mined before the call fails
	 * @param pollInterval how often the receipt of a sent transaction is polled
	 */
	public record Chain(
			String rpcUrl,
			long chainId,
			String recordRegistryAddress,
			String consentManagerAddress,
			String researchSettlementAddress,
			String gatewayPrivateKey,
			Duration requestTimeout,
			Duration receiptTimeout,
			Duration pollInterval) {

		public boolean hasGatewayKey() {
			return gatewayPrivateKey != null && !gatewayPrivateKey.isBlank();
		}

		@Override
		public String toString() {
			return "Chain[rpcUrl=" + rpcUrl + ", chainId=" + chainId
					+ ", recordRegistryAddress=" + recordRegistryAddress
					+ ", consentManagerAddress=" + consentManagerAddress
					+ ", researchSettlementAddress=" + researchSettlementAddress
					+ ", gatewayPrivateKey=" + (hasGatewayKey() ? "<redacted>" : "<unset>")
					+ ", requestTimeout=" + requestTimeout + ", receiptTimeout=" + receiptTimeout
					+ ", pollInterval=" + pollInterval + "]";
		}
	}

	/**
	 * @param nodeAApiUrl Kubo RPC API of the first private node
	 * @param nodeBApiUrl Kubo RPC API of the second private node
	 * @param connectTimeout TCP connect timeout towards a node
	 * @param requestTimeout upper bound for one RPC call (add, cat, pin)
	 */
	public record Ipfs(String nodeAApiUrl, String nodeBApiUrl, Duration connectTimeout, Duration requestTimeout) {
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
