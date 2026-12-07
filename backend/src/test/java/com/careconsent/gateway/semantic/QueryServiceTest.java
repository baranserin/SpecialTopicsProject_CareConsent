package com.careconsent.gateway.semantic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.ModelFactory;
import org.apache.jena.riot.Lang;
import org.apache.jena.riot.RDFDataMgr;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.OpaqueIds;
import com.careconsent.gateway.semantic.QueryService.QueryResult;
import com.careconsent.gateway.semantic.QueryService.QuerySource;

import tools.jackson.databind.JsonNode;

/**
 * TC-QRY-001 at the query boundary: the ten labelled cases of
 * {@code semantic/queries/fixtures/query-fixtures.json} run through {@link QueryService} over payloads built
 * exactly as an import stores them, with the semantic module's {@code p01}–{@code p03} bundles. QF04 is
 * only reachable here, because the API never takes a window start. TC-QRY-003: only granted versions enter
 * the dataset, only SELECT columns leave it, and the dataset is closed after success and failure.
 */
class QueryServiceTest {

	static final FhirRdfMapper MAPPER = new FhirRdfMapper();

	static final QueryService QUERIES = new QueryService(new ShapesCheck());

	/** Every fixture version by label ({@code P01/ms04}), payload as stored by {@link HealthRecordImporter}. */
	static final Map<String, QuerySource> SOURCES = new HashMap<>();

	static final Map<Bytes32, String> LABELS = new HashMap<>();

	static {
		for (String patient : List.of("P01", "P02", "P03")) {
			JsonNode bundle = RepoFixtures.validBundle(patient);
			List<JsonNode> resources = FhirImportValidator.resources(bundle);
			JsonNode patientResource = resources.stream()
					.filter(r -> "Patient".equals(r.get("resourceType").asString())).findFirst().orElseThrow();
			for (JsonNode r : resources) {
				if (r == patientResource) {
					continue;
				}
				String label = patient + "/" + r.get("id").asString();
				Model payload = ModelFactory.createDefaultModel().add(MAPPER.mapPatient(patientResource, false))
						.add(MAPPER.mapRecord(r, FhirRdfMapper.THIS_VERSION));
				java.io.StringWriter turtle = new java.io.StringWriter();
				RDFDataMgr.write(turtle, payload, Lang.TURTLE);
				Bytes32 versionId = OpaqueIds.versionIdFor("fixture:" + label);
				SOURCES.put(label, new QuerySource(versionId, turtle.toString()));
				LABELS.put(versionId, label);
			}
		}
	}

	@AfterEach
	void resetSeam() {
		QUERIES.setAfterLoad(null);
	}

	static List<QuerySource> granted(JsonNode fixture) {
		String patient = fixture.get("patient").asString();
		JsonNode grant = fixture.get("grant");
		if ("all".equals(grant.get("mode").asString())) {
			return SOURCES.entrySet().stream().filter(e -> e.getKey().startsWith(patient + "/"))
					.map(Map.Entry::getValue).toList();
		}
		List<QuerySource> out = new ArrayList<>();
		grant.get("versions").forEach(v -> out.add(SOURCES.get(v.asString())));
		return out;
	}

	static Stream<Arguments> fixtures() {
		JsonNode all = RepoFixtures.json(RepoFixtures.SEMANTIC.resolve("queries/fixtures/query-fixtures.json"));
		List<Arguments> out = new ArrayList<>();
		all.forEach(f -> out.add(Arguments.of(f.get("id").asString(), f)));
		return out.stream();
	}

	static List<String> labels(QueryResult result) {
		return result.derivedFrom().stream().map(LABELS::get).toList();
	}

	@ParameterizedTest(name = "{0}")
	@MethodSource("fixtures")
	@DisplayName("TC-QRY-001 each labelled fixture returns exactly its expected versions in order")
	void labelledFixtures(String id, JsonNode fixture) {
		QueryTemplate template = QueryTemplate.byId(fixture.get("template").asString()).orElseThrow();
		QueryWindow window = fixture.has("window")
				? new QueryWindow(Instant.parse(fixture.get("window").get(0).asString()),
						Instant.parse(fixture.get("window").get(1).asString()))
				: null;
		List<String> expected = new ArrayList<>();
		fixture.get("expected").forEach(e -> expected.add(e.asString()));

		QueryResult result = QUERIES.run(template, fixture.get("patient").asString(), window, granted(fixture));

		assertThat(labels(result)).as(id).containsExactlyElementsOf(expected);
		assertThat(result.empty()).isEqualTo(expected.isEmpty());
		assertThat(result.rows()).allSatisfy(row -> assertThat(row.keySet()).isSubsetOf(result.columns()));
	}

	@Test
	@DisplayName("TC-QRY-001 T1 rows carry the template's columns, ongoing use has no period end")
	void t1Projection() {
		QueryResult result = QUERIES.run(QueryTemplate.T1, "P01",
				new QueryWindow(Instant.parse("2025-12-01T00:00:00Z"), Instant.parse("2026-12-01T00:00:00Z")),
				granted(fixture("QF01")));

		assertThat(result.columns()).containsExactly("version", "code", "label", "status", "periodStart", "periodEnd",
				"recordedAt");
		Map<String, String> ms08 = result.rows().get(0);
		assertThat(LABELS.get(Bytes32.fromHex(ms08.get("version")))).isEqualTo("P01/ms08");
		assertThat(ms08).doesNotContainKey("periodEnd");
		assertThat(ms08).containsKeys("code", "label", "status", "periodStart", "recordedAt");
		assertThat(result.used()).as("QF01 grants every P01 version").hasSize(25);
	}

	@Test
	@DisplayName("TC-QRY-001 QF09/QF10 keep missing optional values missing and recorded units unconverted")
	void optionalFieldsAndUnits() {
		QueryWindow window = new QueryWindow(Instant.parse("2026-10-01T00:00:00Z"), Instant.parse("2026-12-01T00:00:00Z"));
		QueryResult symptoms = QUERIES.run(QueryTemplate.T4, "P01", window, granted(fixture("QF09")));
		assertThat(symptoms.rows().get(0)).doesNotContainKeys("valueQuantity", "unit");

		QueryResult exercise = QUERIES.run(QueryTemplate.T5, "P01", window, granted(fixture("QF10")));
		assertThat(exercise.rows()).allSatisfy(row -> assertThat(row).containsKeys("valueQuantity", "unit"));
	}

	@Test
	@DisplayName("TC-QRY-001 isolation: another patient's version handed in by mistake still never matches")
	void patientFilterIsASecondLineOfDefence() {
		List<QuerySource> mixed = new ArrayList<>(granted(fixture("QF01")));
		mixed.add(SOURCES.get("P02/ms01"));

		QueryResult result = QUERIES.run(QueryTemplate.T1, "P01",
				new QueryWindow(Instant.parse("2025-12-01T00:00:00Z"), Instant.parse("2026-12-01T00:00:00Z")), mixed);

		assertThat(labels(result)).doesNotContain("P02/ms01").containsExactly("P01/ms08", "P01/ms05", "P01/ms09",
				"P01/ms04", "P01/ms02");
	}

	@Test
	@DisplayName("TC-QRY-003 only the granted versions enter the dataset and it is closed afterwards")
	void onlyGrantedVersionsAndClosed() {
		List<String> loadedVersions = new ArrayList<>();
		QUERIES.setAfterLoad(ds -> ds.getDefaultModel()
				.listSubjectsWithProperty(org.apache.jena.vocabulary.RDF.type)
				.filterKeep(r -> r.isURIResource() && r.getURI().startsWith(FhirRdfMapper.versionIri("")))
				.forEachRemaining(r -> loadedVersions.add(r.getURI())));
		long opened = QUERIES.datasetsOpened();
		long closed = QUERIES.datasetsClosed();

		QUERIES.run(QueryTemplate.T1, "P01",
				new QueryWindow(Instant.parse("2025-12-01T00:00:00Z"), Instant.parse("2026-12-01T00:00:00Z")),
				granted(fixture("QF02")));

		assertThat(loadedVersions).containsExactlyInAnyOrder(
				FhirRdfMapper.versionIri(SOURCES.get("P01/ms01").versionId().toHex().substring(2)),
				FhirRdfMapper.versionIri(SOURCES.get("P01/ms04").versionId().toHex().substring(2)),
				FhirRdfMapper.versionIri(SOURCES.get("P01/ms05").versionId().toHex().substring(2)));
		assertThat(QUERIES.datasetsOpened() - opened).isEqualTo(1);
		assertThat(QUERIES.datasetsClosed() - closed).isEqualTo(1);
	}

	@Test
	@DisplayName("TC-QRY-003 a failure after the dataset was created yields no result and still closes it")
	void failureAfterCreationClosesDataset() {
		QUERIES.setAfterLoad(ds -> {
			throw new IllegalStateException("controlled failure after dataset creation");
		});
		long closed = QUERIES.datasetsClosed();

		assertThatThrownBy(() -> QUERIES.run(QueryTemplate.T2, "P01", null, granted(fixture("QF05"))))
				.isInstanceOf(IllegalStateException.class);
		assertThat(QUERIES.datasetsClosed() - closed).isEqualTo(1);
		assertThat(QUERIES.datasetsOpened()).isEqualTo(QUERIES.datasetsClosed());

		QUERIES.setAfterLoad(null);
		QueryResult next = QUERIES.run(QueryTemplate.T2, "P03", null, granted(fixture("QF06")));
		assertThat(next.empty()).as("a later request sees no residual data").isTrue();
	}

	@Test
	@DisplayName("a payload that is not Turtle is an integrity failure, with the dataset closed")
	void brokenPayload() {
		long closed = QUERIES.datasetsClosed();
		assertThatThrownBy(() -> QUERIES.run(QueryTemplate.T2, "P01", null,
				List.of(new QuerySource(OpaqueIds.newVersionId(), "this is { not turtle"))))
				.isInstanceOf(IntegrityException.class);
		assertThat(QUERIES.datasetsClosed() - closed).isEqualTo(1);
	}

	static JsonNode fixture(String id) {
		return fixtures().map(a -> (JsonNode) a.get()[1]).filter(f -> id.equals(f.get("id").asString())).findFirst()
				.orElseThrow();
	}
}
