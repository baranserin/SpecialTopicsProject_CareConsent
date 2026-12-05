package com.careconsent.gateway.semantic;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.stereotype.Component;

import tools.jackson.databind.JsonNode;

/**
 * Layer 1 of import validation: the FHIR-level rules R01–R13 of {@code semantic/mappings/fhir-to-rdf.md}.
 *
 * <p>A line-by-line port of {@code validate_bundle} in {@code semantic/tools/semref.py}: same rules, same
 * order, same {@code (rule, field)} pairs, so that every negative fixture N01–N20 yields exactly the error
 * list the reference produces. Field names are FHIR paths; no submitted value is ever echoed back.
 */
@Component
public class FhirImportValidator {

	/** One violated rule, e.g. {@code R02 Condition.subject}. */
	public record Violation(String rule, String field) {

		public String message() {
			return switch (rule) {
				case "R01" -> "unsupported resource type";
				case "R02" -> "clinical resource without a patient reference";
				case "R03" -> "patient reference is not a Patient in this bundle";
				case "R04" -> "duplicate resource id";
				case "R05" -> "modifierExtension is not supported";
				case "R06" -> "invalid date or UTC dateTime";
				case "R07" -> "status code outside the allowed set";
				case "R08" -> "period ends before it starts";
				case "R09" -> "required field missing";
				case "R10" -> "quantity value is not numeric";
				case "R11" -> "invalid ATC code";
				case "R12" -> "birthDate is after the evaluation date";
				case "R13" -> "quantity value without unit";
				default -> "invalid";
			};
		}
	}

	public static final Set<String> SUPPORTED = Set.of("Patient", "Condition", "MedicationStatement",
			"AllergyIntolerance", "Observation");

	static final String ATC_SYSTEM = "http://www.whocc.no/atc";

	private static final Set<String> COND_STATUS = Set.of("active", "recurrence", "relapse", "inactive", "remission",
			"resolved");

	private static final Set<String> COND_VERIF = Set.of("unconfirmed", "provisional", "differential", "confirmed",
			"refuted", "entered-in-error");

	private static final Set<String> MED_STATUS = Set.of("active", "completed", "entered-in-error", "intended",
			"stopped", "on-hold", "unknown", "not-taken");

	private static final Set<String> ALG_STATUS = Set.of("active", "inactive", "resolved");

	private static final Set<String> ALG_VERIF = Set.of("unconfirmed", "confirmed", "refuted", "entered-in-error");

	private static final Set<String> OBS_STATUS = Set.of("registered", "preliminary", "final", "amended", "corrected",
			"cancelled", "entered-in-error", "unknown");

	private static final Pattern DATE = Pattern.compile("\\d{4}-\\d{2}-\\d{2}");

	private static final Pattern DATE_TIME = Pattern.compile("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z");

	private static final Pattern ATC = Pattern.compile("[A-Z][0-9]{2}[A-Z]{2}[0-9]{2}");

	/**
	 * @param bundle a parsed FHIR Bundle
	 * @param evaluationDate a birthDate after this day violates R12 (the fixtures use 2026-12-01)
	 * @return the violations in reference order; empty when the bundle is valid
	 */
	public List<Violation> validate(JsonNode bundle, LocalDate evaluationDate) {
		List<Violation> errors = new ArrayList<>();
		Instant evaluation = evaluationDate.atStartOfDay(ZoneOffset.UTC).toInstant();
		List<JsonNode> resources = resources(bundle);
		Set<String> patients = new HashSet<>();
		for (JsonNode r : resources) {
			if ("Patient".equals(text(r.get("resourceType"))) && r.has("id")) {
				patients.add(text(r.get("id")));
			}
		}
		Set<String> seen = new HashSet<>();
		for (JsonNode r : resources) {
			String rt = text(r.get("resourceType"));
			String rid = r.has("id") ? r.get("id").toString() : "null";
			if (rt == null || !SUPPORTED.contains(rt)) {
				errors.add(new Violation("R01", String.valueOf(rt)));
				continue;
			}
			if (!seen.add(rt + "\u0000" + rid)) {
				errors.add(new Violation("R04", rt + ".id"));
			}
			if (r.has("modifierExtension")) {
				errors.add(new Violation("R05", rt + ".modifierExtension"));
			}
			if (rt.equals("Patient")) {
				JsonNode b = r.get("birthDate");
				if (b != null && !b.isNull()) {
					Optional<Instant> d = parseDateTime(b);
					if (d.isEmpty()) {
						errors.add(new Violation("R06", "Patient.birthDate"));
					}
					else if (d.get().isAfter(evaluation)) {
						errors.add(new Violation("R12", "Patient.birthDate"));
					}
				}
				continue;
			}
			checkPatientLink(r, rt, patients, errors);
			need(r, rt, "meta.lastUpdated", errors);
			JsonNode lastUpdated = get(r, "meta.lastUpdated");
			if (truthy(lastUpdated) && parseDateTime(lastUpdated).isEmpty()) {
				errors.add(new Violation("R06", rt + ".meta.lastUpdated"));
			}
			switch (rt) {
				case "Condition" -> checkCondition(r, errors);
				case "AllergyIntolerance" -> checkAllergy(r, errors);
				case "MedicationStatement" -> checkMedication(r, errors);
				default -> checkObservation(r, errors);
			}
		}
		return errors;
	}

	private static void checkPatientLink(JsonNode r, String rt, Set<String> patients, List<Violation> errors) {
		String subField = rt.equals("AllergyIntolerance") ? "patient" : "subject";
		JsonNode ref = get(r, subField + ".reference");
		if (!truthy(ref)) {
			errors.add(new Violation("R02", rt + "." + subField));
			return;
		}
		String reference = ref.isString() ? ref.asString() : ref.toString();
		if (!reference.startsWith("Patient/") || !patients.contains(reference.substring("Patient/".length()))) {
			errors.add(new Violation("R03", rt + "." + subField));
		}
	}

	private static void checkCondition(JsonNode r, List<Violation> errors) {
		need(r, "Condition", "clinicalStatus.coding.code", errors);
		need(r, "Condition", "code.coding.code", errors);
		status(r, "Condition", "clinicalStatus.coding.code", COND_STATUS, errors);
		status(r, "Condition", "verificationStatus.coding.code", COND_VERIF, errors);
		JsonNode onset = r.get("onsetDateTime");
		if (onset != null && !onset.isNull() && parseDateTime(onset).isEmpty()) {
			errors.add(new Violation("R06", "Condition.onsetDateTime"));
		}
	}

	private static void checkAllergy(JsonNode r, List<Violation> errors) {
		need(r, "AllergyIntolerance", "clinicalStatus.coding.code", errors);
		need(r, "AllergyIntolerance", "code.coding.code", errors);
		status(r, "AllergyIntolerance", "clinicalStatus.coding.code", ALG_STATUS, errors);
		status(r, "AllergyIntolerance", "verificationStatus.coding.code", ALG_VERIF, errors);
	}

	private static void checkMedication(JsonNode r, List<Violation> errors) {
		String rt = "MedicationStatement";
		need(r, rt, "status", errors);
		need(r, rt, "medicationCodeableConcept.coding.code", errors);
		need(r, rt, "effectivePeriod.start", errors);
		status(r, rt, "status", MED_STATUS, errors);
		JsonNode coding = get(r, "medicationCodeableConcept.coding");
		if (truthy(coding) && coding.isArray()) {
			JsonNode first = coding.get(0);
			if (ATC_SYSTEM.equals(text(first.get("system")))) {
				String code = first.has("code") && first.get("code").isString() ? first.get("code").asString() : "";
				if (!ATC.matcher(code).matches()) {
					errors.add(new Violation("R11", rt + ".medicationCodeableConcept.coding.code"));
				}
			}
		}
		JsonNode s = get(r, "effectivePeriod.start");
		JsonNode e = get(r, "effectivePeriod.end");
		Optional<Instant> ds = truthy(s) ? parseDateTime(s) : Optional.empty();
		Optional<Instant> de = truthy(e) ? parseDateTime(e) : Optional.empty();
		if (truthy(s) && ds.isEmpty()) {
			errors.add(new Violation("R06", rt + ".effectivePeriod.start"));
		}
		if (truthy(e) && de.isEmpty()) {
			errors.add(new Violation("R06", rt + ".effectivePeriod.end"));
		}
		if (ds.isPresent() && de.isPresent() && de.get().isBefore(ds.get())) {
			errors.add(new Violation("R08", rt + ".effectivePeriod"));
		}
	}

	private static void checkObservation(JsonNode r, List<Violation> errors) {
		String rt = "Observation";
		need(r, rt, "status", errors);
		need(r, rt, "code.coding.code", errors);
		need(r, rt, "effectiveDateTime", errors);
		status(r, rt, "status", OBS_STATUS, errors);
		JsonNode effective = r.get("effectiveDateTime");
		if (effective != null && !effective.isNull() && parseDateTime(effective).isEmpty()) {
			errors.add(new Violation("R06", "Observation.effectiveDateTime"));
		}
		JsonNode q = r.get("valueQuantity");
		if (q != null && !q.isNull()) {
			JsonNode v = q.get("value");
			if (v == null || !v.isNumber()) {
				errors.add(new Violation("R10", "Observation.valueQuantity.value"));
			}
			else if (!truthy(q.get("unit"))) {
				errors.add(new Violation("R13", "Observation.valueQuantity.unit"));
			}
		}
	}

	/** R09: {@code _get(r, path) in (None, "")}. */
	private static void need(JsonNode r, String rt, String path, List<Violation> errors) {
		JsonNode v = get(r, path);
		if (v == null || v.isNull() || (v.isString() && v.asString().isEmpty())) {
			errors.add(new Violation("R09", rt + "." + path));
		}
	}

	/** R07: a present value outside the allowed set. */
	private static void status(JsonNode r, String rt, String path, Set<String> allowed, List<Violation> errors) {
		JsonNode v = get(r, path);
		if (v != null && !v.isNull() && !(v.isString() && allowed.contains(v.asString()))) {
			errors.add(new Violation("R07", rt + "." + path));
		}
	}

	static List<JsonNode> resources(JsonNode bundle) {
		List<JsonNode> out = new ArrayList<>();
		JsonNode entries = bundle == null ? null : bundle.get("entry");
		if (entries != null && entries.isArray()) {
			for (JsonNode e : entries) {
				JsonNode r = e.get("resource");
				out.add(r != null && r.isObject() ? r : tools.jackson.databind.node.JsonNodeFactory.instance.objectNode());
			}
		}
		return out;
	}

	/**
	 * {@code semref._get}: follows a dotted path; at a list it continues with the first element.
	 * Returns null when any step is missing.
	 */
	static JsonNode get(JsonNode node, String path) {
		JsonNode cur = node;
		for (String part : path.split("\\.")) {
			if (cur != null && cur.isArray()) {
				cur = cur.isEmpty() ? null : cur.get(0);
			}
			if (cur == null || !cur.isObject() || !cur.has(part)) {
				return null;
			}
			cur = cur.get(part);
		}
		return cur;
	}

	/** Public form of {@link #get}: dotted FHIR path, continuing with the first element of any list. */
	public static JsonNode path(JsonNode node, String path) {
		return get(node, path);
	}

	static String text(JsonNode node) {
		return node != null && node.isString() ? node.asString() : null;
	}

	/** Python truthiness for JSON values: null, "", empty containers, false and 0 are false. */
	static boolean truthy(JsonNode v) {
		if (v == null || v.isNull()) {
			return false;
		}
		if (v.isString()) {
			return !v.asString().isEmpty();
		}
		if (v.isBoolean()) {
			return v.asBoolean();
		}
		if (v.isNumber()) {
			return v.asDouble() != 0;
		}
		return !v.isEmpty();
	}

	/**
	 * {@code semref.parse_dt}: {@code yyyy-MM-dd} (midnight UTC) or {@code yyyy-MM-ddTHH:mm:ssZ}, both with
	 * real calendar values. Anything else, including non-strings, is invalid.
	 */
	static Optional<Instant> parseDateTime(JsonNode value) {
		if (value == null || !value.isString()) {
			return Optional.empty();
		}
		String s = value.asString();
		try {
			if (DATE.matcher(s).matches()) {
				return Optional.of(LocalDate.parse(s).atStartOfDay(ZoneOffset.UTC).toInstant());
			}
			if (DATE_TIME.matcher(s).matches()) {
				return Optional.of(LocalDateTime.parse(s.substring(0, 19)).toInstant(ZoneOffset.UTC));
			}
		}
		catch (DateTimeParseException ex) {
			return Optional.empty();
		}
		return Optional.empty();
	}
}
