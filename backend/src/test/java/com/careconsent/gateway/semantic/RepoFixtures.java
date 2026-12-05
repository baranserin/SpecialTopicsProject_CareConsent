package com.careconsent.gateway.semantic;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Fixtures owned by other modules, read in place from the repository (never copied): the semantic
 * module's {@code semantic/fixtures/} and the acceptance module's {@code acceptance/fixtures/}.
 * Maven runs tests from {@code backend/}, so the repository root is {@code ..}.
 */
final class RepoFixtures {

	static final Path ROOT = Path.of("..").toAbsolutePath().normalize();

	static final Path SEMANTIC = ROOT.resolve("semantic");

	static final Path ACCEPTANCE = ROOT.resolve("acceptance");

	/** The fixtures' evaluation date ({@code EVAL_DATE} in semref.py, {@code validationDate} in the acceptance manifest). */
	static final LocalDate EVALUATION_DATE = LocalDate.of(2026, 12, 1);

	static final JsonMapper JSON = JsonMapper.builder().build();

	private RepoFixtures() {
	}

	static JsonNode json(Path path) {
		try {
			return JSON.readTree(Files.readString(path));
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	static String text(Path path) {
		try {
			return Files.readString(path);
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	static JsonNode validBundle(String patient) {
		return json(SEMANTIC.resolve("fixtures/valid/" + patient.toLowerCase() + ".fhir.json"));
	}

	static List<Path> acceptanceBundles() {
		try (Stream<Path> files = Files.list(ACCEPTANCE.resolve("fixtures/valid"))) {
			return files.filter(p -> p.getFileName().toString().endsWith(".fhir.json")).sorted().toList();
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}
}
