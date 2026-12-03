package com.careconsent.gateway.api;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Liveness check for the frontend and the demo scripts. Deliberately reveals nothing about
 * dependencies (chain, IPFS, key service); their availability is reported per request as
 * {@code UNAVAILABLE} by the endpoints that need them.
 */
@RestController
@RequestMapping("/api")
public class HealthController {

	@GetMapping("/health")
	public Map<String, String> health() {
		return Map.of("status", "UP");
	}
}
