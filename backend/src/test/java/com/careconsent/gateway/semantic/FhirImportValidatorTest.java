package com.careconsent.gateway.semantic;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

import com.careconsent.gateway.semantic.FhirImportValidator.Violation;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Parity of the Java rules R01–R13 with semref.py, on the fixtures of the semantic and acceptance modules. */
class FhirImportValidatorTest {

	final FhirImportValidator validator = new FhirImportValidator();

	/** TC-IMP-002: each N01–N20 file yields exactly its manifest rule and field, and nothing else (as check.py). */
	@TestFactory
	Stream<DynamicTest> negativeFixturesMatchTheirManifestExactly() {
		JsonNode manifest = RepoFixtures.json(RepoFixtures.SEMANTIC.resolve("fixtures/invalid/manifest.json"));
		assertThat(manifest.size()).isEqualTo(20);
		List<DynamicTest> tests = new ArrayList<>();
		for (JsonNode m : manifest) {
			String file = m.get("file").asString();
			Violation expected = new Violation(m.get("expectedRule").asString(), m.get("expectedField").asString());
			tests.add(DynamicTest.dynamicTest(file + " → " + expected.rule() + " " + expected.field(), () -> {
				JsonNode bundle = RepoFixtures.json(RepoFixtures.SEMANTIC.resolve("fixtures/invalid/" + file));
				assertThat(validator.validate(bundle, RepoFixtures.EVALUATION_DATE)).containsExactly(expected);
			}));
		}
		return tests.stream();
	}

	@Test
	void theSemanticSmokeBundlesAreValid() {
		for (String patient : List.of("P01", "P02", "P03")) {
			assertThat(validator.validate(RepoFixtures.validBundle(patient), RepoFixtures.EVALUATION_DATE))
					.as(patient).isEmpty();
		}
	}

	/** TC-IMP-001 (validation part): all 50 acceptance bundles pass layer 1. */
	@Test
	void allFiftyAcceptanceBundlesAreValid() {
		List<Path> bundles = RepoFixtures.acceptanceBundles();
		assertThat(bundles).hasSize(50);
		for (Path bundle : bundles) {
			assertThat(validator.validate(RepoFixtures.json(bundle), RepoFixtures.EVALUATION_DATE))
					.as(bundle.getFileName().toString()).isEmpty();
		}
	}

	@Test
	void theEvaluationDateDecidesR12() {
		ObjectNode bundle = (ObjectNode) RepoFixtures.validBundle("P01");
		((ObjectNode) bundle.get("entry").get(0).get("resource")).put("birthDate", "2026-12-02");

		assertThat(validator.validate(bundle, RepoFixtures.EVALUATION_DATE))
				.containsExactly(new Violation("R12", "Patient.birthDate"));
		assertThat(validator.validate(bundle, RepoFixtures.EVALUATION_DATE.plusDays(1))).isEmpty();
	}

	@Test
	void impossibleCalendarDatesAreR06() {
		ObjectNode bundle = (ObjectNode) RepoFixtures.validBundle("P01");
		((ObjectNode) bundle.get("entry").get(0).get("resource")).put("birthDate", "1968-02-30");

		assertThat(validator.validate(bundle, RepoFixtures.EVALUATION_DATE))
				.containsExactly(new Violation("R06", "Patient.birthDate"));
	}

	@Test
	void anEmptyOrShapelessBundleHasNoResourcesToReject() {
		assertThat(validator.validate(RepoFixtures.JSON.readTree("{}"), RepoFixtures.EVALUATION_DATE)).isEmpty();
	}
}
