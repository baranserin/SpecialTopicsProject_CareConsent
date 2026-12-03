package com.careconsent.gateway.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
		"careconsent.chain.gateway-private-key=0xabc123secret",
		"careconsent.keys.kek-path=C:/secret/location/dev.kek" })
class CareConsentPropertiesTest {

	@Autowired
	CareConsentProperties properties;

	@Test
	void bindsLocalDefaults() {
		assertThat(properties.chain().rpcUrl()).isEqualTo("http://127.0.0.1:8545");
		assertThat(properties.chain().chainId()).isEqualTo(31337L);
		assertThat(properties.chain().requestTimeout()).isEqualTo(java.time.Duration.ofSeconds(10));
		assertThat(properties.chain().receiptTimeout()).isEqualTo(java.time.Duration.ofSeconds(30));
		assertThat(properties.chain().pollInterval()).isEqualTo(java.time.Duration.ofMillis(250));
		assertThat(properties.ipfs().nodeAApiUrl()).isEqualTo("http://127.0.0.1:5001");
		assertThat(properties.ipfs().nodeBApiUrl()).isEqualTo("http://127.0.0.1:5002");
		assertThat(properties.ipfs().connectTimeout()).isEqualTo(java.time.Duration.ofSeconds(2));
		assertThat(properties.ipfs().requestTimeout()).isEqualTo(java.time.Duration.ofSeconds(30));
		assertThat(properties.cors().allowedOrigins()).containsExactly("http://localhost:5173");
	}

	@Test
	void toStringNeverRevealsSecrets() {
		String text = properties.toString();
		assertThat(text).doesNotContain("0xabc123secret").doesNotContain("secret/location");
		assertThat(text).contains("<redacted>");
	}
}
