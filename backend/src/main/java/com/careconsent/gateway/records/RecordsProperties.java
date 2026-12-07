package com.careconsent.gateway.records;

import java.util.Map;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Record import settings ({@code careconsent.records.*}).
 *
 * @param patientBindings wallet address → synthetic FHIR patient id, fixed by configuration (development:
 *        Anvil #2 is patient P01). A wallet not listed here is bound to the patient of its first accepted
 *        import, and from then on may only import bundles of that patient.
 */
@ConfigurationProperties(prefix = "careconsent.records")
public record RecordsProperties(Map<String, String> patientBindings) {

	public RecordsProperties {
		patientBindings = patientBindings == null ? Map.of() : Map.copyOf(patientBindings);
	}
}
