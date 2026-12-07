package com.careconsent.gateway.semantic;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

import org.springframework.core.io.ClassPathResource;

/**
 * The five reviewed clinical query templates of {@code semantic/queries/README.md}. A client names one of
 * these ids and nothing else: there is no way to send SPARQL text, an update or a {@code SERVICE} clause
 * (FR-16, TC-QRY-002). The {@code .rq} files are read from the classpath, where the build places them
 * straight from the semantic module.
 */
public enum QueryTemplate {

	T1("t1-antibiotic-use.rq", true),

	T2("t2-active-conditions.rq", false),

	T3("t3-active-allergies.rq", false),

	T4("t4-symptom-observations.rq", true),

	T5("t5-exercise-observations.rq", true);

	private final String file;

	private final boolean usesWindow;

	private volatile String text;

	QueryTemplate(String file, boolean usesWindow) {
		this.file = file;
		this.usesWindow = usesWindow;
	}

	/** True for the interval templates, which bind {@code ?windowStart} and {@code ?windowEnd}. */
	public boolean usesWindow() {
		return usesWindow;
	}

	/** The reviewed SPARQL text, exactly as committed in {@code semantic/queries/}. */
	public String sparql() {
		String current = text;
		if (current == null) {
			String path = "semantic/queries/" + file;
			try (InputStream in = new ClassPathResource(path).getInputStream()) {
				current = new String(in.readAllBytes(), StandardCharsets.UTF_8);
			}
			catch (IOException ex) {
				throw new UncheckedIOException("cannot read " + path, ex);
			}
			text = current;
		}
		return current;
	}

	/** {@code T1}…{@code T5}, case-sensitive as in the frontend's {@code TemplateId}; anything else is empty. */
	public static Optional<QueryTemplate> byId(String id) {
		if (id == null) {
			return Optional.empty();
		}
		for (QueryTemplate t : values()) {
			if (t.name().equals(id)) {
				return Optional.of(t);
			}
		}
		return Optional.empty();
	}
}
