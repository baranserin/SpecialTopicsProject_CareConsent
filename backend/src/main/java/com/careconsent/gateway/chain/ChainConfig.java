package com.careconsent.gateway.chain;

import java.time.Duration;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.http.HttpService;

import com.careconsent.gateway.config.CareConsentProperties;

import okhttp3.OkHttpClient;

/**
 * The web3j client for the configured JSON-RPC endpoint. Building it opens no connection. Every
 * request is bounded by {@code careconsent.chain.request-timeout}, so a hung node turns into
 * {@code UNAVAILABLE} instead of a blocked request thread. No HTTP logging interceptor is installed.
 */
@Configuration(proxyBeanMethods = false)
class ChainConfig {

	@Bean(destroyMethod = "shutdown")
	Web3j web3j(CareConsentProperties properties) {
		CareConsentProperties.Chain chain = properties.chain();
		Duration timeout = chain.requestTimeout() == null ? Duration.ofSeconds(10) : chain.requestTimeout();
		OkHttpClient http = new OkHttpClient.Builder()
				.connectTimeout(timeout)
				.readTimeout(timeout)
				.writeTimeout(timeout)
				.callTimeout(timeout)
				.build();
		return Web3j.build(new HttpService(chain.rpcUrl(), http));
	}
}
