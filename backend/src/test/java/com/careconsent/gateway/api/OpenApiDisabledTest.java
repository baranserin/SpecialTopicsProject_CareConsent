package com.careconsent.gateway.api;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/** Outside the dev profile the OpenAPI description is not served. */
@SpringBootTest
@AutoConfigureMockMvc
class OpenApiDisabledTest {

	@Autowired
	MockMvc mvc;

	@Test
	void theDescriptionIsOffByDefault() throws Exception {
		mvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
	}
}
