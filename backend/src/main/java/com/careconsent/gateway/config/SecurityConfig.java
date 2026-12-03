package com.careconsent.gateway.config;

import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.util.matcher.IpAddressMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Baseline HTTP security. Until wallet-challenge sign-in exists (Phase 6) every endpoint except the
 * health checks is closed: the gateway fails closed rather than exposing anything unauthenticated.
 * No username/password login, no HTTP Basic, no server-side session.
 */
@Configuration
public class SecurityConfig {

	/**
	 * Development-only endpoints under {@code /api/dev/**} (the storage round-trip demo). This chain
	 * exists only in the {@code dev} profile and admits loopback callers only; in every other profile
	 * the path falls through to {@link #apiSecurity} and is closed.
	 */
	@Bean
	@Order(1)
	@Profile("dev")
	SecurityFilterChain devSecurity(HttpSecurity http) throws Exception {
		IpAddressMatcher ipv4Loopback = new IpAddressMatcher("127.0.0.1");
		IpAddressMatcher ipv6Loopback = new IpAddressMatcher("::1");
		http
				.securityMatcher("/api/dev/**")
				.csrf(csrf -> csrf.disable())
				.httpBasic(basic -> basic.disable())
				.formLogin(form -> form.disable())
				.logout(logout -> logout.disable())
				.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.FORBIDDEN)))
				.authorizeHttpRequests(auth -> auth.anyRequest().access((authentication, context) ->
						new AuthorizationDecision(ipv4Loopback.matches(context.getRequest())
								|| ipv6Loopback.matches(context.getRequest()))));
		return http.build();
	}

	@Bean
	SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
		http
				.csrf(csrf -> csrf.disable()) // stateless JSON API; no cookies are issued
				.cors(cors -> {
				})
				.httpBasic(basic -> basic.disable())
				.formLogin(form -> form.disable())
				.logout(logout -> logout.disable())
				.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
				.authorizeHttpRequests(auth -> auth
						.requestMatchers(HttpMethod.GET, "/api/health", "/actuator/health").permitAll()
						.anyRequest().authenticated());
		return http.build();
	}

	/** No local user accounts: identities come from wallet signatures only. */
	@Bean
	InMemoryUserDetailsManager noLocalUsers() {
		return new InMemoryUserDetailsManager();
	}

	@Bean
	CorsConfigurationSource corsConfigurationSource(CareConsentProperties properties) {
		CorsConfiguration config = new CorsConfiguration();
		config.setAllowedOrigins(properties.cors().allowedOrigins());
		config.setAllowedMethods(List.of("GET", "POST", "OPTIONS"));
		config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
		config.setAllowCredentials(false);
		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/api/**", config);
		return source;
	}
}
