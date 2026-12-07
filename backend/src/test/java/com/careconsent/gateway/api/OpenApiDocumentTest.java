package com.careconsent.gateway.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The OpenAPI description (springdoc, enabled by the dev profile) lists every public gateway endpoint. The
 * description is written to {@code target/openapi.json}; {@code docs/backend-openapi.json} is a copy of it.
 */
@SpringBootTest(properties = "springdoc.api-docs.enabled=true")
@AutoConfigureMockMvc
class OpenApiDocumentTest {

	@Autowired
	MockMvc mvc;

	@Test
	void describesEveryGatewayEndpoint() throws Exception {
		String body = mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn().getResponse()
				.getContentAsString();
		JsonNode doc = JsonMapper.builder().build().readTree(body);
		List<String> paths = new ArrayList<>();
		doc.get("paths").propertyNames().forEach(paths::add);

		assertThat(paths).contains("/api/health", "/api/auth/challenge", "/api/auth/verify", "/api/auth/logout",
				"/api/records", "/api/records/import", "/api/records/versions/{versionId}/corrections",
				"/api/records/versions/{versionId}/registration", "/api/scopes", "/api/access-requests",
				"/api/access-requests/{requestId}/grant", "/api/access-requests/{requestId}/refuse",
				"/api/research-requests/{requestId}/terms", "/api/queries/{templateId}", "/api/research/exports",
				"/api/research/exports/{releaseId}/settlement", "/api/receipts");
		assertThat(paths).noneMatch(p -> p.startsWith("/api/dev"));

		Files.createDirectories(Path.of("target"));
		Files.writeString(Path.of("target", "openapi.json"),
				JsonMapper.builder().build().writerWithDefaultPrettyPrinter().writeValueAsString(doc));
	}
}
