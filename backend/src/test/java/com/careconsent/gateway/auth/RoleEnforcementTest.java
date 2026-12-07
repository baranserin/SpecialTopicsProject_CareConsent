package com.careconsent.gateway.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.test.web.servlet.MockMvc;

import com.careconsent.gateway.auth.ChallengeService.VerifiedWallet;

/**
 * The bearer filter and method security together: a session token authenticates its wallet, and
 * {@code @PreAuthorize} keeps each role to its own endpoints (FR-01, NFR-02).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(RoleEnforcementTest.ProbeController.class)
class RoleEnforcementTest {

	@RestController
	static class ProbeController {

		@GetMapping("/api/test-probe/patient")
		@PreAuthorize("hasRole('PATIENT')")
		Map<String, String> patientOnly(@AuthenticationPrincipal WalletSession session) {
			return Map.of("role", session.role().wireName());
		}

		@GetMapping("/api/test-probe/any")
		Map<String, String> anySignedIn(@AuthenticationPrincipal WalletSession session) {
			return Map.of("role", session.role().wireName());
		}
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	SessionStore sessions;

	String tokenFor(Role role) {
		return sessions.create(new VerifiedWallet(TestWallets.address(TestWallets.PATIENT), role, 31337)).token();
	}

	@Test
	void aSessionTokenAuthenticatesItsWallet() throws Exception {
		mvc.perform(get("/api/test-probe/any").header("Authorization", "Bearer " + tokenFor(Role.CLINICIAN)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.role").value("clinician"));
	}

	@Test
	void theRightRolePasses() throws Exception {
		mvc.perform(get("/api/test-probe/patient").header("Authorization", "Bearer " + tokenFor(Role.PATIENT)))
				.andExpect(status().isOk());
	}

	@Test
	void anotherRoleIsDeniedWithAJsonBody() throws Exception {
		for (Role role : new Role[] { Role.CLINICIAN, Role.RESEARCHER }) {
			mvc.perform(get("/api/test-probe/patient").header("Authorization", "Bearer " + tokenFor(role)))
					.andExpect(status().isForbidden())
					.andExpect(content().json("{\"code\":\"DENIED\"}"));
		}
	}

	@Test
	void missingUnknownOrRevokedTokensAreUnauthenticated() throws Exception {
		String revoked = tokenFor(Role.PATIENT);
		sessions.revoke(revoked);
		String[] headers = { null, "Bearer ", "Bearer " + "A".repeat(43), "Bearer " + revoked, "Basic dXNlcjpwYXNz" };
		for (String value : headers) {
			var request = get("/api/test-probe/patient");
			if (value != null) {
				request.header("Authorization", value);
			}
			mvc.perform(request)
					.andExpect(status().isUnauthorized())
					.andExpect(header().doesNotExist("WWW-Authenticate"))
					.andExpect(content().json("{\"code\":\"UNAUTHENTICATED\"}"));
		}
	}
}
