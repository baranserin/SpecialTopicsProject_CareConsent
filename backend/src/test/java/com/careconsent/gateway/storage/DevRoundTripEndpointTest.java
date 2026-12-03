package com.careconsent.gateway.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/**
 * The dev-profile round-trip endpoint, end to end through the real pipeline, over fake Kubo nodes,
 * an in-memory manifest and a throw-away KEK (nothing is written under backend/data/).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
class DevRoundTripEndpointTest {

	private static final String PLANTED = "planted-synthetic-finding";

	private static final FakeKuboNode NODE_A = start();

	private static final FakeKuboNode NODE_B = start();

	@Autowired
	MockMvc mvc;

	private static FakeKuboNode start() {
		try {
			return new FakeKuboNode();
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	@DynamicPropertySource
	static void isolate(DynamicPropertyRegistry registry) throws IOException {
		Path kekDir = Files.createTempDirectory("cc-dev-roundtrip");
		registry.add("spring.datasource.url", () -> "jdbc:h2:mem:dev-roundtrip;DB_CLOSE_DELAY=-1");
		registry.add("careconsent.keys.kek-path", () -> kekDir.resolve("dev.kek").toString());
		registry.add("careconsent.ipfs.node-a-api-url", NODE_A::apiUrl);
		registry.add("careconsent.ipfs.node-b-api-url", NODE_B::apiUrl);
	}

	@AfterEach
	void clearFaults() {
		NODE_A.fault.set(FakeKuboNode.Fault.NONE);
		NODE_B.fault.set(FakeKuboNode.Fault.NONE);
	}

	@AfterAll
	static void stop() {
		NODE_A.close();
		NODE_B.close();
	}

	private static String body(String resourceType, String replaces) {
		return """
				{"ownerAddress":"0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC","resourceType":"%s",%s
				 "record":{"resourceType":"%s","id":"syn-1","note":"%s"}}"""
				.formatted(resourceType, replaces == null ? "" : "\"replacesVersionId\":\"" + replaces + "\",",
						resourceType, PLANTED);
	}

	@Test
	void storesAndLoadsASyntheticRecord() throws Exception {
		String response = mvc.perform(post("/api/dev/storage/roundtrip").contentType(MediaType.APPLICATION_JSON)
				.content(body("Observation", null)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.roundTripMatches").value(true))
				.andExpect(jsonPath("$.versionId").value(org.hamcrest.Matchers.matchesPattern("0x[0-9a-f]{64}")))
				.andExpect(jsonPath("$.ciphertextDigest").value(org.hamcrest.Matchers.matchesPattern("0x[0-9a-f]{64}")))
				.andExpect(jsonPath("$.replacesVersionId").value("0x" + "0".repeat(64)))
				.andReturn().getResponse().getContentAsString();

		assertThat(response).doesNotContain(PLANTED);
		for (String cid : NODE_A.pins) {
			assertThat(response).doesNotContain(cid);
		}
	}

	@Test
	void demonstratesACorrection() throws Exception {
		String first = mvc.perform(post("/api/dev/storage/roundtrip").contentType(MediaType.APPLICATION_JSON)
				.content(body("Condition", null)))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		String versionId = first.replaceAll(".*\"versionId\":\"(0x[0-9a-f]{64})\".*", "$1");

		mvc.perform(post("/api/dev/storage/roundtrip").contentType(MediaType.APPLICATION_JSON)
				.content(body("Condition", versionId)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.replacesVersionId").value(versionId))
				.andExpect(jsonPath("$.roundTripMatches").value(true));
	}

	@Test
	void invalidInputIs422() throws Exception {
		mvc.perform(post("/api/dev/storage/roundtrip").contentType(MediaType.APPLICATION_JSON)
				.content(body("Patient", null)))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
		mvc.perform(post("/api/dev/storage/roundtrip").contentType(MediaType.APPLICATION_JSON).content("{not json"))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
	}

	@Test
	void corruptedStorageIs409WithNoContent() throws Exception {
		NODE_A.fault.set(FakeKuboNode.Fault.CORRUPT_CAT);

		String response = mvc.perform(post("/api/dev/storage/roundtrip").contentType(MediaType.APPLICATION_JSON)
				.content(body("Observation", null)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("INTEGRITY_FAILURE"))
				.andReturn().getResponse().getContentAsString();
		assertThat(response).doesNotContain(PLANTED).doesNotContain("digest");
	}

	@Test
	void unavailableStorageIs503() throws Exception {
		NODE_B.fault.set(FakeKuboNode.Fault.ERROR_500);

		mvc.perform(post("/api/dev/storage/roundtrip").contentType(MediaType.APPLICATION_JSON)
				.content(body("Observation", null)))
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.code").value("UNAVAILABLE"));
	}

	@Test
	void onlyLoopbackCallersAreServed() throws Exception {
		mvc.perform(post("/api/dev/storage/roundtrip").contentType(MediaType.APPLICATION_JSON)
				.content(body("Observation", null))
				.with(request -> {
					request.setRemoteAddr("192.168.1.20");
					return request;
				}))
				.andExpect(status().isForbidden());
	}
}
