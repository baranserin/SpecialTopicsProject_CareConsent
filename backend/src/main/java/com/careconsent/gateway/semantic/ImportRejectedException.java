package com.careconsent.gateway.semantic;

import java.util.List;

/**
 * An import failed validation (layer 1 rules R01–R13 or layer 2 SHACL) before anything was stored or
 * pinned. Maps to 422 {@code VALIDATION_FAILED} with the list of {@link ImportError}s.
 */
public class ImportRejectedException extends RuntimeException {

	/**
	 * @param rule {@code R01}…{@code R13}, or {@code SHACL}
	 * @param field FHIR path for rule violations; {@code <NodeShape> <path>} for SHACL
	 */
	public record ImportError(String rule, String field, String message) {
	}

	private final List<ImportError> errors;

	public ImportRejectedException(List<ImportError> errors) {
		super(errors.size() + " import validation error(s)");
		this.errors = List.copyOf(errors);
	}

	public List<ImportError> errors() {
		return errors;
	}
}
