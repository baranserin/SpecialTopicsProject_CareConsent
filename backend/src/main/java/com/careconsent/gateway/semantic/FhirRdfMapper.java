package com.careconsent.gateway.semantic;

import java.util.Map;
import java.util.regex.Pattern;

import org.apache.jena.datatypes.xsd.XSDDatatype;
import org.apache.jena.rdf.model.Literal;
import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.ModelFactory;
import org.apache.jena.rdf.model.Property;
import org.apache.jena.rdf.model.Resource;
import org.apache.jena.vocabulary.RDF;
import org.springframework.stereotype.Component;

import tools.jackson.databind.JsonNode;

/**
 * FHIR R4 → RDF, as specified in {@code semantic/mappings/fhir-to-rdf.md} (v0.2) and implemented for
 * reference by {@code map_bundle} in {@code semantic/tools/semref.py}. One FHIR resource becomes one
 * {@code cc:HealthRecordVersion}; the caller chooses its IRI (the opaque version IRI, or
 * {@link #THIS_VERSION} inside a stored payload).
 *
 * <p>Input must already have passed {@link FhirImportValidator}. Patient name, gender and contact data are
 * never mapped (data minimisation). A coding outside the two catalogue systems produces no
 * {@code cc:concept}, which the SHACL layer then rejects.
 */
@Component
public class FhirRdfMapper {

	public static final String NS = "https://careconsent.example/ns#";

	public static final String ID = "https://careconsent.example/id/";

	public static final String CS = "https://careconsent.example/cs/";

	/** Subject of the record inside a stored payload; renamed to the version IRI when the record is loaded. */
	public static final String THIS_VERSION = "urn:careconsent:this-version";

	public static final String MAPPING_VERSION = "careconsent-fhir-rdf:0.2";

	static final String LOCAL_SYSTEM = CS + "demo-catalogue/v0.1";

	static final String KIND_SYSTEM = CS + "observation-kind";

	static final String OBSERVATION_CATEGORY_SYSTEM = "http://terminology.hl7.org/CodeSystem/observation-category";

	private static final Pattern DATE = Pattern.compile("\\d{4}-\\d{2}-\\d{2}");

	private static final Pattern DATE_TIME = Pattern.compile("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z");

	private static final Map<String, String> RECORD_CLASS = Map.of(
			"Condition", "ConditionRecord",
			"MedicationStatement", "MedicationStatementRecord",
			"AllergyIntolerance", "AllergyRecord",
			"Observation", "ObservationRecord");

	public static String patientIri(String patientId) {
		return ID + "patient/" + patientId;
	}

	public static String versionIri(String versionHex) {
		return ID + "version/" + versionHex;
	}

	/** {@code <patient> a cc:PatientProfile} (with {@code cc:birthDate} only when {@code includeBirthDate}). */
	public Model mapPatient(JsonNode patient, boolean includeBirthDate) {
		Model m = newModel();
		Resource p = m.createResource(patientIri(patient.get("id").asString()));
		p.addProperty(RDF.type, m.createResource(NS + "PatientProfile"));
		if (includeBirthDate && patient.hasNonNull("birthDate")) {
			p.addLiteral(cc(m, "birthDate"), date(m, patient.get("birthDate").asString()));
		}
		return m;
	}

	/** The patient id a clinical resource refers to ({@code Patient/<id>}). */
	public static String patientIdOf(JsonNode resource) {
		JsonNode link = resource.has("subject") ? resource.get("subject") : resource.get("patient");
		return link.get("reference").asString().substring("Patient/".length());
	}

	/**
	 * Maps one validated clinical resource.
	 *
	 * @param subjectIri the IRI of the version node ({@link #versionIri} or {@link #THIS_VERSION})
	 */
	public Model mapRecord(JsonNode r, String subjectIri) {
		Model m = newModel();
		String rt = r.get("resourceType").asString();
		Resource n = m.createResource(subjectIri);
		n.addProperty(RDF.type, m.createResource(NS + "HealthRecordVersion"));
		n.addProperty(RDF.type, m.createResource(NS + RECORD_CLASS.get(rt)));
		n.addProperty(cc(m, "subject"), m.createResource(patientIri(patientIdOf(r))));
		n.addLiteral(cc(m, "resourceType"), lit(m, rt));
		n.addLiteral(cc(m, "sourceResource"), lit(m, rt + "/" + r.get("id").asString()));
		n.addLiteral(cc(m, "recordedAt"), lit(m, r.get("meta").get("lastUpdated").asString()));
		switch (rt) {
			case "Condition", "AllergyIntolerance" -> {
				n.addLiteral(cc(m, "status"), lit(m, firstCode(r.get("clinicalStatus"))));
				if (r.has("verificationStatus")) {
					n.addLiteral(cc(m, "verificationStatus"), lit(m, firstCode(r.get("verificationStatus"))));
				}
				addConcept(m, n, r.get("code"));
				if (rt.equals("Condition") && r.has("onsetDateTime")) {
					n.addLiteral(cc(m, "onsetAt"), date(m, r.get("onsetDateTime").asString()));
				}
			}
			case "MedicationStatement" -> {
				n.addLiteral(cc(m, "status"), lit(m, r.get("status").asString()));
				addConcept(m, n, r.get("medicationCodeableConcept"));
				JsonNode period = r.get("effectivePeriod");
				n.addLiteral(cc(m, "periodStart"), lit(m, period.get("start").asString()));
				if (period.has("end")) {
					n.addLiteral(cc(m, "periodEnd"), lit(m, period.get("end").asString()));
				}
			}
			default -> {
				n.addLiteral(cc(m, "status"), lit(m, r.get("status").asString()));
				addConcept(m, n, r.get("code"));
				n.addLiteral(cc(m, "observationKind"), lit(m, observationKind(r)));
				n.addLiteral(cc(m, "effectiveAt"), lit(m, r.get("effectiveDateTime").asString()));
				if (r.has("valueQuantity")) {
					JsonNode q = r.get("valueQuantity");
					// Always a typed xsd:decimal, including whole numbers (mapping doc, SHACL ObservationShape).
					n.addLiteral(cc(m, "valueQuantity"), m.createTypedLiteral(q.get("value").toString(), XSDDatatype.XSDdecimal));
					n.addLiteral(cc(m, "unit"), lit(m, q.get("unit").asString()));
				}
			}
		}
		return m;
	}

	private static String observationKind(JsonNode r) {
		String kind = "other";
		JsonNode categories = r.get("category");
		if (categories != null && categories.isArray()) {
			for (JsonNode cat : categories) {
				JsonNode codings = cat.get("coding");
				if (codings == null || !codings.isArray()) {
					continue;
				}
				for (JsonNode c : codings) {
					String system = FhirImportValidator.text(c.get("system"));
					String code = FhirImportValidator.text(c.get("code"));
					if (OBSERVATION_CATEGORY_SYSTEM.equals(system) && "activity".equals(code)) {
						kind = "exercise";
					}
					if (KIND_SYSTEM.equals(system) && "symptom".equals(code)) {
						kind = "symptom";
					}
				}
			}
		}
		return kind;
	}

	private static void addConcept(Model m, Resource n, JsonNode codeableConcept) {
		String iri = conceptIri(codeableConcept);
		if (iri != null) {
			n.addProperty(cc(m, "concept"), m.createResource(iri));
		}
	}

	/** Catalogue IRI of the first coding ({@code semref.concept_for_coding}); null for other systems. */
	public static String conceptIri(JsonNode codeableConcept) {
		if (codeableConcept == null || !codeableConcept.has("coding") || codeableConcept.get("coding").isEmpty()) {
			return null;
		}
		JsonNode coding = codeableConcept.get("coding").get(0);
		String system = FhirImportValidator.text(coding.get("system"));
		String code = FhirImportValidator.text(coding.get("code"));
		if (FhirImportValidator.ATC_SYSTEM.equals(system)) {
			return CS + "atc/" + code;
		}
		if (LOCAL_SYSTEM.equals(system)) {
			return CS + "demo/" + code;
		}
		return null;
	}

	private static String firstCode(JsonNode codeableConcept) {
		return codeableConcept.get("coding").get(0).get("code").asString();
	}

	/** {@code semref._lit} for strings: a UTC dateTime becomes xsd:dateTime, anything else a plain string. */
	private static Literal lit(Model m, String value) {
		if (DATE_TIME.matcher(value).matches()) {
			return m.createTypedLiteral(value, XSDDatatype.XSDdateTime);
		}
		return m.createLiteral(value);
	}

	/** {@code semref._date}: xsd:date or xsd:dateTime, as written. */
	private static Literal date(Model m, String value) {
		return m.createTypedLiteral(value, DATE.matcher(value).matches() ? XSDDatatype.XSDdate : XSDDatatype.XSDdateTime);
	}

	private static Property cc(Model m, String local) {
		return m.createProperty(NS, local);
	}

	private static Model newModel() {
		Model m = ModelFactory.createDefaultModel();
		m.setNsPrefix("cc", NS);
		m.setNsPrefix("xsd", "http://www.w3.org/2001/XMLSchema#");
		return m;
	}
}
