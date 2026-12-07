package com.careconsent.gateway.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

import tools.jackson.databind.json.JsonMapper;

/** TC-AUTH-002 A03 over HTTP: with a 1 ms challenge lifetime, any signature arrives too late. */
@SpringBootTest(properties = {
		"careconsent.auth.challenge-ttl=1ms",
		"careconsent.auth.roles.[0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc]=patient" })
@AutoConfigureMockMvc
class ExpiredChallengeEndpointTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JsonMapper json;

	@Test
	void a03_anExpiredChallengeIsRejected() throws Exception {
		String body = mvc.perform(post("/api/auth/challenge").contentType(MediaType.APPLICATION_JSON)
				.content(json.writeValueAsString(Map.of("address", TestWallets.PATIENT.getAddress(), "chainId", 31337))))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		String message = JsonPath.read(body, "$.message");
		Thread.sleep(5);

		mvc.perform(post("/api/auth/verify").contentType(MediaType.APPLICATION_JSON)
				.content(json.writeValueAsString(Map.of("nonce", JsonPath.read(body, "$.nonce"), "message", message,
						"signature", TestWallets.sign(TestWallets.PATIENT, message),
						"challengeToken", JsonPath.read(body, "$.challengeToken")))))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHENTICATED"))
				.andExpect(jsonPath("$.token").doesNotExist());
	}
}
