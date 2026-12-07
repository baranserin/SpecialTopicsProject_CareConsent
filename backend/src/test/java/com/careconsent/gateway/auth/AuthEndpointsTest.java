package com.careconsent.gateway.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.web3j.crypto.Credentials;

import com.jayway.jsonpath.JsonPath;

import tools.jackson.databind.json.JsonMapper;

/**
 * Wallet sign-in through the HTTP API, following TC-AUTH-001/002 (docs/test-cases.md): variants A01–A08,
 * the unsupported account and the role-bound session.
 */
@SpringBootTest(properties = {
		"careconsent.cors.allowed-origins=" + AuthEndpointsTest.SITE + "," + AuthEndpointsTest.OTHER_SITE,
		"careconsent.auth.roles.[0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc]=patient",
		"careconsent.auth.roles.[0x90f79bf6eb2c4f870365e785982e1f101e93b906]=clinician",
		"careconsent.auth.roles.[0x15d34aaf54267db7d7c367839aaf71a00a2c6a65]=researcher" })
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AuthEndpointsTest {

	static final String SITE = "http://localhost:5173";

	static final String OTHER_SITE = "http://localhost:4173";

	@Autowired
	MockMvc mvc;

	@Autowired
	JsonMapper json;

	/** The challenge response as the client keeps it. */
	record Challenge(String nonce, String message, String challengeToken, String body) {
	}

	Challenge challenge(Credentials wallet) throws Exception {
		String body = mvc.perform(post("/api/auth/challenge").header("Origin", SITE)
				.contentType(MediaType.APPLICATION_JSON)
				.content(json.writeValueAsString(Map.of("address", wallet.getAddress(), "chainId", 31337))))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		return new Challenge(JsonPath.read(body, "$.nonce"), JsonPath.read(body, "$.message"),
				JsonPath.read(body, "$.challengeToken"), body);
	}

	ResultActions verify(String origin, String nonce, String message, String signature, String challengeToken)
			throws Exception {
		Map<String, String> request = new LinkedHashMap<>();
		request.put("nonce", nonce);
		request.put("message", message);
		request.put("signature", signature);
		request.put("challengeToken", challengeToken);
		return mvc.perform(post("/api/auth/verify").header("Origin", origin)
				.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(request)));
	}

	ResultActions signAndVerify(Challenge c, Credentials signer) throws Exception {
		return verify(SITE, c.nonce(), c.message(), TestWallets.sign(signer, c.message()), c.challengeToken());
	}

	String signIn(Credentials wallet) throws Exception {
		String body = signAndVerify(challenge(wallet), wallet).andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		return JsonPath.read(body, "$.token");
	}

	static void assertUnauthenticated(ResultActions result) throws Exception {
		result.andExpect(status().isUnauthorized())
				.andExpect(content().json("{\"code\":\"UNAUTHENTICATED\"}"))
				.andExpect(jsonPath("$.token").doesNotExist());
	}

	@Test
	void theChallengeCarriesTheSigningTextAndItsBindings() throws Exception {
		Challenge c = challenge(TestWallets.PATIENT);

		assertThat((String) JsonPath.read(c.body(), "$.domain")).isEqualTo("localhost:5173");
		assertThat((String) JsonPath.read(c.body(), "$.uri")).isEqualTo(SITE);
		assertThat((String) JsonPath.read(c.body(), "$.address")).isEqualTo("0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");
		assertThat((Integer) JsonPath.read(c.body(), "$.chainId")).isEqualTo(31337);
		Instant issuedAt = Instant.parse(JsonPath.read(c.body(), "$.issuedAt"));
		Instant expiresAt = Instant.parse(JsonPath.read(c.body(), "$.expiresAt"));
		assertThat(Duration.between(issuedAt, expiresAt)).isEqualTo(Duration.ofMinutes(5));
		assertThat(c.message()).startsWith("localhost:5173 wants you to sign in with your Ethereum account:\n"
				+ "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC\n")
				.contains("Nonce: " + c.nonce(), "Chain ID: 31337", "Expiration Time: " + JsonPath.read(c.body(), "$.expiresAt"));
	}

	@Test
	void a01_aValidSignatureYieldsARoleBoundThirtyMinuteSession() throws Exception {
		String body = signAndVerify(challenge(TestWallets.CLINICIAN), TestWallets.CLINICIAN)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.tokenType").value("Bearer"))
				.andExpect(jsonPath("$.role").value("clinician"))
				.andExpect(jsonPath("$.address").value("0x90F79bf6EB2c4f870365E785982E1f101E93b906"))
				.andExpect(jsonPath("$.chainId").value(31337))
				.andReturn().getResponse().getContentAsString();
		Instant signedInAt = Instant.parse(JsonPath.read(body, "$.signedInAt"));
		Instant expiresAt = Instant.parse(JsonPath.read(body, "$.expiresAt"));
		assertThat(Duration.between(signedInAt, expiresAt)).isEqualTo(Duration.ofMinutes(30));

		mvc.perform(get("/api/auth/session").header("Authorization", "Bearer " + JsonPath.read(body, "$.token")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.role").value("clinician"))
				.andExpect(jsonPath("$.token").doesNotExist());
	}

	@Test
	void eachSupportedAccountGetsOnlyItsOwnRole() throws Exception {
		Map<Credentials, String> expected = Map.of(TestWallets.PATIENT, "patient", TestWallets.CLINICIAN, "clinician",
				TestWallets.RESEARCHER, "researcher");
		for (Map.Entry<Credentials, String> e : expected.entrySet()) {
			mvc.perform(get("/api/auth/session").header("Authorization", "Bearer " + signIn(e.getKey())))
					.andExpect(jsonPath("$.role").value(e.getValue()));
		}
	}

	@Test
	void a02_alteredSignatureBytesAreRejected() throws Exception {
		Challenge c = challenge(TestWallets.PATIENT);
		String sig = TestWallets.sign(TestWallets.PATIENT, c.message());
		String altered = sig.substring(0, 40) + (sig.charAt(40) == '0' ? '1' : '0') + sig.substring(41);

		assertUnauthenticated(verify(SITE, c.nonce(), c.message(), altered, c.challengeToken()));
	}

	@Test
	void a04_theSameNonceCannotBeUsedTwice() throws Exception {
		Challenge c = challenge(TestWallets.PATIENT);
		signAndVerify(c, TestWallets.PATIENT).andExpect(status().isOk());

		assertUnauthenticated(signAndVerify(c, TestWallets.PATIENT));
	}

	@Test
	void a05_aMessageRewrittenForAnotherDomainIsRejected() throws Exception {
		Challenge c = challenge(TestWallets.PATIENT);
		String forged = c.message().replace("localhost:5173 wants", "evil.example wants");

		assertUnauthenticated(verify(SITE, c.nonce(), forged, TestWallets.sign(TestWallets.PATIENT, forged), c.challengeToken()));
	}

	@Test
	void a05_verifyingFromAnotherSiteIsRejected() throws Exception {
		Challenge c = challenge(TestWallets.PATIENT);

		assertUnauthenticated(verify(OTHER_SITE, c.nonce(), c.message(), TestWallets.sign(TestWallets.PATIENT, c.message()),
				c.challengeToken()));
	}

	@Test
	void a06_aMessageRewrittenForAnotherChainIsRejected() throws Exception {
		Challenge c = challenge(TestWallets.PATIENT);
		String forged = c.message().replace("Chain ID: 31337", "Chain ID: 1");

		assertUnauthenticated(verify(SITE, c.nonce(), forged, TestWallets.sign(TestWallets.PATIENT, forged), c.challengeToken()));
	}

	@Test
	void a06_noChallengeIsIssuedForAnotherChain() throws Exception {
		mvc.perform(post("/api/auth/challenge").header("Origin", SITE).contentType(MediaType.APPLICATION_JSON)
				.content(json.writeValueAsString(Map.of("address", TestWallets.PATIENT.getAddress(), "chainId", 1))))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
	}

	@Test
	void a07_anotherAccountsSignatureIsRejected() throws Exception {
		assertUnauthenticated(signAndVerify(challenge(TestWallets.PATIENT), TestWallets.RESEARCHER));
	}

	@Test
	void a08_aChallengeCannotBeRedeemedWithAnotherSessionsToken() throws Exception {
		Challenge mine = challenge(TestWallets.PATIENT);
		Challenge other = challenge(TestWallets.PATIENT);

		assertUnauthenticated(verify(SITE, mine.nonce(), mine.message(), TestWallets.sign(TestWallets.PATIENT, mine.message()),
				other.challengeToken()));
	}

	@Test
	void anUnsupportedAccountGetsNoSession() throws Exception {
		signAndVerify(challenge(TestWallets.ADMIN), TestWallets.ADMIN)
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.code").value("DENIED"))
				.andExpect(jsonPath("$.token").doesNotExist());
	}

	@Test
	void incompleteOrUnreadableRequestsAreValidationFailures() throws Exception {
		mvc.perform(post("/api/auth/verify").contentType(MediaType.APPLICATION_JSON).content("{\"nonce\":\"abc\"}"))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
		mvc.perform(post("/api/auth/challenge").contentType(MediaType.APPLICATION_JSON).content("not json"))
				.andExpect(status().isUnprocessableContent());
		mvc.perform(post("/api/auth/challenge").contentType(MediaType.APPLICATION_JSON)
				.content("{\"address\":\"0x1234\",\"chainId\":31337}"))
				.andExpect(status().isUnprocessableContent());
	}

	@Test
	void unknownSitesGetNoChallenge() throws Exception {
		mvc.perform(post("/api/auth/challenge").header("Origin", "http://evil.example").contentType(MediaType.APPLICATION_JSON)
				.content(json.writeValueAsString(Map.of("address", TestWallets.PATIENT.getAddress(), "chainId", 31337))))
				.andExpect(status().isForbidden()); // refused by CORS before reaching the gateway logic
	}

	@Test
	void requestsWithoutATokenAreUnauthenticated() throws Exception {
		assertUnauthenticated(mvc.perform(get("/api/auth/session")));
		assertUnauthenticated(mvc.perform(post("/api/auth/logout")));
	}

	@Test
	void logoutEndsTheSessionAtOnce() throws Exception {
		String token = signIn(TestWallets.PATIENT);
		mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());

		assertUnauthenticated(mvc.perform(get("/api/auth/session").header("Authorization", "Bearer " + token)));
	}

	@Test
	void signInLogsNeverContainTokensSignaturesOrFullAddresses(CapturedOutput output) throws Exception {
		Challenge c = challenge(TestWallets.PATIENT);
		String signature = TestWallets.sign(TestWallets.PATIENT, c.message());
		String body = verify(SITE, c.nonce(), c.message(), signature, c.challengeToken())
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		signAndVerify(challenge(TestWallets.PATIENT), TestWallets.RESEARCHER); // a refused attempt is logged too

		assertThat(output.getAll())
				.contains("signed in as patient")
				.doesNotContain(JsonPath.<String>read(body, "$.token"))
				.doesNotContain(c.challengeToken())
				.doesNotContain(signature.substring(2, 40))
				.doesNotContainIgnoringCase(TestWallets.PATIENT.getAddress().substring(2))
				.doesNotContainIgnoringCase(TestWallets.RESEARCHER.getAddress().substring(2));
	}

	@Test
	void theViteDevSiteMayCallTheSignInEndpoints() throws Exception {
		mvc.perform(options("/api/auth/verify").header("Origin", SITE)
				.header("Access-Control-Request-Method", "POST")
				.header("Access-Control-Request-Headers", "content-type"))
				.andExpect(status().isOk())
				.andExpect(header().string("Access-Control-Allow-Origin", SITE));
	}
}
