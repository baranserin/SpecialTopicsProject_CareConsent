package com.careconsent.gateway.auth;

import java.time.Duration;
import java.util.Map;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Wallet sign-in settings ({@code careconsent.auth.*}).
 *
 * @param challengeTtl how long an issued challenge may be signed and submitted (NFR-03; 5 minutes)
 * @param sessionTtl lifetime of the session token issued after a verified signature (30 minutes)
 * @param maxPendingChallenges upper bound on issued-but-unused challenges held in memory; beyond it the
 *        challenge endpoint answers {@code UNAVAILABLE} instead of growing without limit
 * @param defaultOrigin the relying site written into challenges when a request carries no
 *        {@code Origin} header (scripts, tests); browsers always send one
 * @param roles wallet address → role. Addresses not listed cannot sign in. Development maps the
 *        synthetic Anvil accounts in application-dev.yml
 */
@ConfigurationProperties(prefix = "careconsent.auth")
public record AuthProperties(Duration challengeTtl, Duration sessionTtl, int maxPendingChallenges,
		String defaultOrigin, Map<String, Role> roles) {

	public AuthProperties {
		roles = roles == null ? Map.of() : Map.copyOf(roles);
	}
}
