package com.careconsent.gateway.api;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class HealthControllerTest {

	@Autowired
	MockMvc mvc;

	@Test
	void healthIsPublicAndMinimal() throws Exception {
		mvc.perform(get("/api/health"))
				.andExpect(status().isOk())
				.andExpect(content().json("{\"status\":\"UP\"}", true));
	}

	@Test
	void everythingElseNeedsASignedInWallet() throws Exception {
		mvc.perform(get("/api/records"))
				.andExpect(status().isUnauthorized())
				.andExpect(header().doesNotExist("WWW-Authenticate"))
				.andExpect(content().json("{\"code\":\"UNAUTHENTICATED\"}"));
	}

	@Test
	void theDevRoundTripEndpointIsClosedOutsideTheDevProfile() throws Exception {
		mvc.perform(post("/api/dev/storage/roundtrip").contentType("application/json").content("{}"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void corsAllowsTheViteDevOrigin() throws Exception {
		mvc.perform(options("/api/health")
				.header("Origin", "http://localhost:5173")
				.header("Access-Control-Request-Method", "GET"))
				.andExpect(status().isOk())
				.andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
	}

	@Test
	void corsRejectsUnknownOrigins() throws Exception {
		mvc.perform(options("/api/health")
				.header("Origin", "http://evil.example")
				.header("Access-Control-Request-Method", "GET"))
				.andExpect(status().isForbidden());
	}
}
