package com.careconsent.gateway.semantic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.StringReader;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.ModelFactory;
import org.apache.jena.rdf.model.Resource;
import org.apache.jena.riot.Lang;
import org.apache.jena.riot.RDFDataMgr;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.manifest.ImportBatchRepository;
import com.careconsent.gateway.records.ForeignPatientException;
import com.careconsent.gateway.records.PatientDirectory;
import com.careconsent.gateway.records.RecordsProperties;
import com.careconsent.gateway.semantic.HealthRecordImporter.ImportedVersion;
import com.careconsent.gateway.semantic.ImportRejectedException.ImportError;
import com.careconsent.gateway.storage.PipelineFixture;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/** The whole import over the real crypto, key, IPFS-client and manifest code (fake Kubo nodes). */
class HealthRecordImporterTest {

	static final EvmAddress PATIENT = PipelineFixture.PATIENT;

	static final EvmAddress OTHER = PipelineFixture.OTHER_PATIENT;

	@TempDir
	Path dir;

	PipelineFixture fx;

	PatientDirectory directory;

	HealthRecordImporter importer;

	@BeforeEach
	void setUp() throws Exception {
		fx = new PipelineFixture(dir.resolve("dev.kek"));
		importer = importer(Map.of());
	}

	HealthRecordImporter importer(Map<String, String> configuredBindings) {
		directory = new PatientDirectory(new RecordsProperties(configuredBindings), fx.jdbc, fx.keys);
		return new HealthRecordImporter(new FhirImportValidator(), new FhirRdfMapper(), FhirRdfMapperTest.shapes,
				directory, fx.pipeline, fx.keys, fx.manifest, new ImportBatchRepository(fx.jdbc), fx.anchors,
				Clock.fixed(Instant.parse("2026-12-01T12:00:00Z"), ZoneOffset.UTC));
	}

	@AfterEach
	void tearDown() {
		fx.close();
	}

	static int clinicalResources(JsonNode bundle) {
		return FhirImportValidator.resources(bundle).size() - 1;
	}

	@Test
	void importsEveryClinicalResourceAsItsOwnEncryptedVersion() {
		JsonNode bundle = RepoFixtures.validBundle("P01");

		List<ImportedVersion> imported = importer.importBundle(PATIENT, bundle);

		assertThat(imported).hasSize(clinicalResources(bundle));
		assertThat(imported).extracting(ImportedVersion::versionId).doesNotHaveDuplicates();
		assertThat(imported).allSatisfy(v -> assertThat(v.replacesVersionId()).isEqualTo(Bytes32.ZERO));
		assertThat(imported).extracting(ImportedVersion::sourceResource).contains("MedicationStatement/ms02", "Condition/c04");
		assertThat(fx.manifest.count()).isEqualTo(imported.size());
		assertThat(directory.patientOf(PATIENT)).contains("P01");
	}

	@Test
	void theStoredPayloadIsTheAgreedJsonWithTurtleForThisVersion() throws Exception {
		ImportedVersion ms02 = importer.importBundle(PATIENT, RepoFixtures.validBundle("P01")).stream()
				.filter(v -> v.sourceResource().equals("MedicationStatement/ms02")).findFirst().orElseThrow();

		ObjectNode payload = HealthRecordImporter.readPayload(fx.pipeline.load(ms02.versionId()).plaintext());

		assertThat(payload.get("mappingVersion").asString()).isEqualTo("careconsent-fhir-rdf:0.2");
		assertThat(payload.get("fhirResource").get("id").asString()).isEqualTo("ms02");
		Model rdf = ModelFactory.createDefaultModel();
		RDFDataMgr.read(rdf, new StringReader(payload.get("rdfTurtle").asString()), null, Lang.TURTLE);
		Resource node = rdf.getResource(FhirRdfMapper.THIS_VERSION);
		assertThat(node.getProperty(rdf.createProperty(FhirRdfMapper.NS, "sourceResource")).getString())
				.isEqualTo("MedicationStatement/ms02");
		assertThat(node.getPropertyResourceValue(rdf.createProperty(FhirRdfMapper.NS, "subject")).getURI())
				.isEqualTo(FhirRdfMapper.patientIri("P01"));
		assertThat(rdf.listStatements(null, rdf.createProperty(FhirRdfMapper.NS, "birthDate"), (Resource) null).hasNext())
				.as("data minimisation: no birthDate in record payloads").isFalse();
	}

	/** TC-IMP-002 (integration part): every malformed fixture is rejected with its rule and nothing is pinned. */
	@Test
	void malformedBundlesAreRejectedBeforeAnyPinOrManifestRow() {
		JsonNode manifest = RepoFixtures.json(RepoFixtures.SEMANTIC.resolve("fixtures/invalid/manifest.json"));
		for (JsonNode m : manifest) {
			JsonNode bundle = RepoFixtures.json(RepoFixtures.SEMANTIC.resolve("fixtures/invalid/" + m.get("file").asString()));
			assertThatThrownBy(() -> importer.importBundle(PATIENT, bundle))
					.as(m.get("file").asString())
					.isInstanceOfSatisfying(ImportRejectedException.class, ex -> assertThat(ex.errors())
							.extracting(ImportError::rule, ImportError::field)
							.containsExactly(org.assertj.core.groups.Tuple.tuple(m.get("expectedRule").asString(),
									m.get("expectedField").asString())));
		}
		assertThat(fx.pinnedObjects()).isZero();
		assertThat(fx.manifest.count()).isZero();
		assertThat(directory.patientOf(PATIENT)).isEmpty();
	}

	/** TC-IMP-003 step 1: P02 data in a P01 session is denied before storage. */
	@Test
	void anotherPatientsBundleIsDeniedForABoundWallet() {
		importer.importBundle(PATIENT, RepoFixtures.validBundle("P01"));
		int pinned = fx.pinnedObjects();

		assertThatThrownBy(() -> importer.importBundle(PATIENT, RepoFixtures.validBundle("P02")))
				.isInstanceOf(ForeignPatientException.class);
		assertThat(fx.pinnedObjects()).isEqualTo(pinned);
	}

	@Test
	void aPatientBoundToOneWalletCannotBeImportedByAnother() {
		importer.importBundle(OTHER, RepoFixtures.validBundle("P02"));

		assertThatThrownBy(() -> importer.importBundle(PATIENT, RepoFixtures.validBundle("P02")))
				.isInstanceOf(ForeignPatientException.class);
		assertThat(directory.patientOf(PATIENT)).isEmpty();
	}

	@Test
	void configuredBindingsAreEnforcedFromTheStart() {
		importer = importer(Map.of(PATIENT.value(), "P01"));

		assertThatThrownBy(() -> importer.importBundle(OTHER, RepoFixtures.validBundle("P01")))
				.isInstanceOf(ForeignPatientException.class);
		assertThatThrownBy(() -> importer.importBundle(PATIENT, RepoFixtures.validBundle("P02")))
				.isInstanceOf(ForeignPatientException.class);
		assertThat(importer.importBundle(PATIENT, RepoFixtures.validBundle("P01"))).isNotEmpty();
	}

	/** TC-IMP-003 steps 2–3: a graph mutated just before SHACL is rejected by the engine, before storage. */
	@Test
	void aGraphLosingItsSubjectBeforeShaclIsRejectedWithoutStorage() {
		importer.setBeforeShapes(graph -> {
			graph.remove(graph.listStatements(null, graph.createProperty(FhirRdfMapper.NS, "subject"), (Resource) null)
					.toList().get(0));
			return graph;
		});

		assertThatThrownBy(() -> importer.importBundle(PATIENT, RepoFixtures.validBundle("P01")))
				.isInstanceOfSatisfying(ImportRejectedException.class, ex -> assertThat(ex.errors())
						.extracting(ImportError::rule, ImportError::field)
						.containsExactly(org.assertj.core.groups.Tuple.tuple("SHACL", "VersionShape cc:subject")));
		assertThat(fx.pinnedObjects()).isZero();
		assertThat(directory.patientOf(PATIENT)).as("a rejected bundle binds nobody").isEmpty();
	}

	@Test
	void bundlesMustDescribeExactlyOnePatientAndSomeRecords() {
		ObjectNode noRecords = RepoFixtures.JSON.createObjectNode().put("resourceType", "Bundle");
		noRecords.putArray("entry").add(RepoFixtures.validBundle("P01").get("entry").get(0));
		assertThatThrownBy(() -> importer.importBundle(PATIENT, noRecords)).isInstanceOf(ValidationFailedException.class);

		ObjectNode twoPatients = (ObjectNode) RepoFixtures.validBundle("P01");
		((ArrayNode) twoPatients.get("entry")).add(RepoFixtures.validBundle("P02").get("entry").get(0));
		assertThatThrownBy(() -> importer.importBundle(PATIENT, twoPatients)).isInstanceOf(ValidationFailedException.class);

		assertThatThrownBy(() -> importer.importBundle(PATIENT, RepoFixtures.JSON.readTree("[]")))
				.isInstanceOf(ValidationFailedException.class);
		assertThat(fx.pinnedObjects()).isZero();
	}

	/** S11 / FR-15: a correction is a new version linked to an unchanged predecessor. */
	@Test
	void aCorrectionIsANewLinkedVersion() {
		List<ImportedVersion> first = importer.importBundle(PATIENT, RepoFixtures.validBundle("P01"));
		ImportedVersion c04 = first.stream().filter(v -> v.sourceResource().equals("Condition/c04")).findFirst().orElseThrow();
		byte[] before = fx.pipeline.load(c04.versionId()).plaintext();

		ImportedVersion corrected = importer.importCorrection(PATIENT, singleResource("P01", "Condition/c04", "resolved"),
				c04.versionId());

		assertThat(corrected.replacesVersionId()).isEqualTo(c04.versionId());
		assertThat(corrected.versionId()).isNotEqualTo(c04.versionId());
		assertThat(fx.pipeline.load(c04.versionId()).plaintext()).isEqualTo(before);
		assertThat(HealthRecordImporter.readPayload(fx.pipeline.load(corrected.versionId()).plaintext())
				.get("fhirResource").get("clinicalStatus").get("coding").get(0).get("code").asString()).isEqualTo("resolved");
	}

	@Test
	void aCorrectionMustHoldOneResourceOfTheSameType() {
		List<ImportedVersion> first = importer.importBundle(PATIENT, RepoFixtures.validBundle("P01"));
		Bytes32 condition = first.stream().filter(v -> v.resourceType().equals("Condition")).findFirst().orElseThrow().versionId();

		assertThatThrownBy(() -> importer.importCorrection(PATIENT, RepoFixtures.validBundle("P01"), condition))
				.isInstanceOf(ValidationFailedException.class);
		JsonNode medication = singleResource("P01", "MedicationStatement/ms02", null);
		assertThatThrownBy(() -> importer.importCorrection(PATIENT, medication, condition))
				.isInstanceOf(ValidationFailedException.class);
	}

	/** The Patient entry plus one resource of the P01 fixture, optionally with a new clinical status. */
	static JsonNode singleResource(String patient, String sourceResource, String newClinicalStatus) {
		JsonNode full = RepoFixtures.validBundle(patient);
		ObjectNode bundle = RepoFixtures.JSON.createObjectNode().put("resourceType", "Bundle").put("type", "collection");
		ArrayNode entry = bundle.putArray("entry");
		entry.add(full.get("entry").get(0));
		for (JsonNode e : full.get("entry")) {
			JsonNode r = e.get("resource");
			if ((r.get("resourceType").asString() + "/" + r.get("id").asString()).equals(sourceResource)) {
				ObjectNode copy = (ObjectNode) e.deepCopy();
				if (newClinicalStatus != null) {
					((ObjectNode) copy.get("resource").get("clinicalStatus").get("coding").get(0)).put("code", newClinicalStatus);
				}
				entry.add(copy);
			}
		}
		return bundle;
	}
}
