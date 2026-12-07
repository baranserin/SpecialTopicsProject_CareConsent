package com.careconsent.gateway.semantic;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;

import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.ModelFactory;
import org.apache.jena.rdf.model.Resource;
import org.apache.jena.rdf.model.Statement;
import org.apache.jena.riot.Lang;
import org.apache.jena.riot.RDFDataMgr;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.careconsent.gateway.semantic.ShapesCheck.ShapeViolation;

import tools.jackson.databind.JsonNode;

/**
 * The Java mapper against the semantic module's expected Turtle, and Jena SHACL on the result
 * (TC-IMP-001, TC-IMP-003).
 */
class FhirRdfMapperTest {

	static final FhirRdfMapper mapper = new FhirRdfMapper();

	static final ShapesCheck shapes = new ShapesCheck();

	/** {@code semref.version_hex}: fixtures use the pseudo-uuid {@code fixture:<patient>/<resource id>}. */
	static String fixtureVersionHex(String label) throws Exception {
		byte[] digest = MessageDigest.getInstance("SHA-256")
				.digest(("CareConsent:Version:v1:fixture:" + label).getBytes(StandardCharsets.UTF_8));
		return HexFormat.of().formatHex(digest);
	}

	/** Maps a whole bundle the way the fixtures were generated: patient profile with birthDate + one node per record. */
	static Model mapLikeTheFixtures(JsonNode bundle) throws Exception {
		Model all = ModelFactory.createDefaultModel();
		for (JsonNode r : FhirImportValidator.resources(bundle)) {
			if (r.get("resourceType").asString().equals("Patient")) {
				all.add(mapper.mapPatient(r, true));
			}
			else {
				String label = FhirRdfMapper.patientIdOf(r) + "/" + r.get("id").asString();
				all.add(mapper.mapRecord(r, FhirRdfMapper.versionIri(fixtureVersionHex(label))));
			}
		}
		return all;
	}

	@ParameterizedTest
	@ValueSource(strings = { "P01", "P02", "P03" })
	void mappingIsIsomorphicWithTheSemanticFixtures(String patient) throws Exception {
		Model expected = ModelFactory.createDefaultModel();
		RDFDataMgr.read(expected, new StringReader(RepoFixtures.text(
				RepoFixtures.SEMANTIC.resolve("fixtures/valid/" + patient.toLowerCase() + ".ttl"))), null, Lang.TURTLE);

		Model actual = mapLikeTheFixtures(RepoFixtures.validBundle(patient));

		assertThat(actual.isIsomorphicWith(expected))
				.as("Java mapping of %s equals %s.ttl", patient, patient.toLowerCase()).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = { "P01", "P02", "P03" })
	void theMappedFixturesConformToTheShapes(String patient) throws Exception {
		assertThat(shapes.validate(mapLikeTheFixtures(RepoFixtures.validBundle(patient)))).isEmpty();
	}

	/** TC-IMP-001: all 50 acceptance bundles map to conforming graphs, one opaque version node per resource. */
	@Test
	void allAcceptanceBundlesMapToConformingGraphs() throws Exception {
		int records = 0;
		for (Path file : RepoFixtures.acceptanceBundles()) {
			JsonNode bundle = RepoFixtures.json(file);
			Model graph = mapLikeTheFixtures(bundle);
			assertThat(shapes.validate(graph)).as(file.getFileName().toString()).isEmpty();
			records += graph.listSubjectsWithProperty(org.apache.jena.vocabulary.RDF.type,
					graph.createResource(FhirRdfMapper.NS + "HealthRecordVersion")).toList().size();
		}
		assertThat(records).isEqualTo(1000);
	}

	/** TC-IMP-003: removing the sole cc:subject of one version is a VersionShape violation on cc:subject. */
	@Test
	void aVersionWithoutSubjectViolatesVersionShape() throws Exception {
		Model graph = mapLikeTheFixtures(RepoFixtures.validBundle("P01"));
		Statement subject = graph.listStatements(null, graph.createProperty(FhirRdfMapper.NS, "subject"), (Resource) null)
				.toList().get(0);
		graph.remove(subject);

		List<ShapeViolation> violations = shapes.validate(graph);

		assertThat(violations).containsExactly(new ShapeViolation("VersionShape", "cc:subject",
				violations.get(0).message()));
	}

	@Test
	void aCodeOutsideTheCatalogueIsRejected() throws Exception {
		JsonNode bundle = RepoFixtures.validBundle("P01");
		JsonNode coding = FhirImportValidator.resources(bundle).get(1).get("medicationCodeableConcept").get("coding").get(0);
		((tools.jackson.databind.node.ObjectNode) coding).put("code", "J01ZZ99");

		assertThat(shapes.validate(mapLikeTheFixtures(bundle)))
				.anySatisfy(v -> assertThat(v.path()).isEqualTo("cc:concept"));
	}

	@Test
	void quantitiesAreAlwaysTypedDecimals() throws Exception {
		Model graph = mapLikeTheFixtures(RepoFixtures.validBundle("P01"));
		List<Statement> values = graph.listStatements(null, graph.createProperty(FhirRdfMapper.NS, "valueQuantity"),
				(org.apache.jena.rdf.model.RDFNode) null).toList();
		assertThat(values).isNotEmpty().allSatisfy(s ->
				assertThat(s.getLiteral().getDatatypeURI()).isEqualTo("http://www.w3.org/2001/XMLSchema#decimal"));
	}

	@Test
	void personalFieldsAreNeverMapped() throws Exception {
		JsonNode bundle = RepoFixtures.validBundle("P01");
		JsonNode patient = FhirImportValidator.resources(bundle).get(0);
		((tools.jackson.databind.node.ObjectNode) patient).put("gender", "female");
		((tools.jackson.databind.node.ObjectNode) patient).putArray("name").addObject().put("family", "SYNTHETIC-DIRECT-ID");

		Model graph = mapper.mapPatient(patient, true);
		java.io.StringWriter out = new java.io.StringWriter();
		graph.write(out, "TURTLE");
		assertThat(out.toString()).doesNotContain("SYNTHETIC-DIRECT-ID").doesNotContain("female");
	}
}
