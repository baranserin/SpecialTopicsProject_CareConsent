package com.careconsent.gateway.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;

/**
 * Title and security scheme of the OpenAPI description at {@code /v3/api-docs} (dev profile only). The
 * request and response examples, error codes and release rules are in {@code docs/backend-api.md}.
 */
@Configuration(proxyBeanMethods = false)
public class OpenApiConfig {

	@Bean
	OpenAPI careConsentOpenApi() {
		return new OpenAPI()
				.info(new Info().title("CareConsent gateway API").version("0.1")
						.description("Trusted gateway of CareConsent: wallet sign-in, record import, consent scopes, "
								+ "clinical template queries, research exports and release receipts. Synthetic data "
								+ "only. Examples and error codes: docs/backend-api.md."))
				.components(new Components().addSecuritySchemes("wallet-session", new SecurityScheme()
						.type(SecurityScheme.Type.HTTP).scheme("bearer")
						.description("Session token from POST /api/auth/verify (signed wallet challenge)")))
				.addSecurityItem(new SecurityRequirement().addList("wallet-session"));
	}
}
