package com.careconsent.gateway.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.util.matcher.IpAddressMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.careconsent.gateway.api.ApiError;
import com.careconsent.gateway.auth.BearerTokenFilter;
import com.careconsent.gateway.auth.SessionStore;

import jakarta.servlet.http.HttpServletResponse;

/**
 * HTTP security. Callers sign in with a wallet challenge ({@code /api/auth/challenge}, {@code /api/auth/verify})
 * and then send {@code Authorization: Bearer <token>}; {@link BearerTokenFilter} turns the token into a
 * {@link com.careconsent.gateway.auth.WalletSession} with authority {@code ROLE_PATIENT},
 * {@code ROLE_CLINICIAN} or {@code ROLE_RESEARCHER}. Endpoints restrict roles with {@code @PreAuthorize}.
 *
 * <p>Only the health checks and the two sign-in calls are public; everything else fails closed with
 * 401 {@code UNAUTHENTICATED}, and a signed-in caller with the wrong role gets 403 {@code DENIED}.
 * No username/password login, no HTTP Basic, no cookies or HTTP session.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

	static final String UNAUTHENTICATED_BODY = "{\"code\":\"" + ApiError.UNAUTHENTICATED
			+ "\",\"message\":\"sign in with your wallet to use this endpoint\"}";

	static final String DENIED_BODY = "{\"code\":\"" + ApiError.DENIED
			+ "\",\"message\":\"your role may not use this endpoint\"}";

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
	SecurityFilterChain apiSecurity(HttpSecurity http, SessionStore sessions) throws Exception {
		http
				.csrf(csrf -> csrf.disable()) // stateless JSON API; no cookies are issued
				.cors(cors -> {
				})
				.httpBasic(basic -> basic.disable())
				.formLogin(form -> form.disable())
				.logout(logout -> logout.disable())
				.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.exceptionHandling(e -> e
						.authenticationEntryPoint((request, response, ex) ->
								writeJson(response, HttpStatus.UNAUTHORIZED, UNAUTHENTICATED_BODY))
						.accessDeniedHandler((request, response, ex) ->
								writeJson(response, HttpStatus.FORBIDDEN, DENIED_BODY)))
				.addFilterBefore(new BearerTokenFilter(sessions), AuthorizationFilter.class)
				.authorizeHttpRequests(auth -> auth
						.requestMatchers(HttpMethod.GET, "/api/health", "/actuator/health").permitAll()
						// The OpenAPI description; it exists only when springdoc.api-docs.enabled (dev profile).
						.requestMatchers(HttpMethod.GET, "/v3/api-docs", "/v3/api-docs/**").permitAll()
						.requestMatchers(HttpMethod.POST, "/api/auth/challenge", "/api/auth/verify").permitAll()
						.anyRequest().authenticated());
		return http.build();
	}

	private static void writeJson(HttpServletResponse response, HttpStatus status, String body) throws IOException {
		response.setStatus(status.value());
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.setCharacterEncoding(StandardCharsets.UTF_8.name());
		response.getWriter().write(body);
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
