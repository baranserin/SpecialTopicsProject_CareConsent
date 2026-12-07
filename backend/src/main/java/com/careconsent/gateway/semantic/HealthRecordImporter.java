package com.careconsent.gateway.semantic;

import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.UnaryOperator;

import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.ModelFactory;
import org.apache.jena.riot.Lang;
import org.apache.jena.riot.RDFDataMgr;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.records.PatientDirectory;
import com.careconsent.gateway.semantic.FhirImportValidator.Violation;
import com.careconsent.gateway.semantic.ImportRejectedException.ImportError;
import com.careconsent.gateway.semantic.ShapesCheck.ShapeViolation;
import com.careconsent.gateway.storage.StoragePipeline;
import com.careconsent.gateway.storage.StoredVersion;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * The whole import of a FHIR bundle (UC-02, FR-03…FR-06), in the order of {@code fhir-to-rdf.md} §Pipeline:
 *
 * <ol>
 * <li>bundle shape and exactly one Patient → layer 1 rules R01–R13 ({@link FhirImportValidator})</li>
 * <li>map every clinical resource to RDF and check the whole graph with SHACL ({@link ShapesCheck})</li>
 * <li>the Patient must be the signed-in wallet's patient ({@link PatientDirectory}, TC-IMP-003)</li>
 * <li>only then, one encrypted payload per resource through the {@link StoragePipeline}</li>
 * </ol>
 *
 * A rejected bundle therefore triggers no pin and no manifest row (TC-IMP-002). The payload is the JSON
 * {@code {mappingVersion, fhirResource, rdfTurtle}} of decision D17, with the record node named
 * {@link FhirRdfMapper#THIS_VERSION}, because the versionId is assigned while storing.
 */
@Service
public class HealthRecordImporter {

	private static final Logger log = LoggerFactory.getLogger(HealthRecordImporter.class);

	private final FhirImportValidator validator;

	private final FhirRdfMapper mapper;

	private final ShapesCheck shapes;

	private final PatientDirectory patients;

	private final StoragePipeline storage;

	private final Clock clock;

	private final JsonMapper json = JsonMapper.builder().build();

	/** Test seam (TC-IMP-003): sees and may alter the mapped graph just before SHACL. Identity in production. */
	private volatile UnaryOperator<Model> beforeShapes = UnaryOperator.identity();

	@Autowired
	public HealthRecordImporter(FhirImportValidator validator, FhirRdfMapper mapper, ShapesCheck shapes,
			PatientDirectory patients, StoragePipeline storage) {
		this(validator, mapper, shapes, patients, storage, Clock.systemUTC());
	}

	HealthRecordImporter(FhirImportValidator validator, FhirRdfMapper mapper, ShapesCheck shapes,
			PatientDirectory patients, StoragePipeline storage, Clock clock) {
		this.validator = validator;
		this.mapper = mapper;
		this.shapes = shapes;
		this.patients = patients;
		this.storage = storage;
		this.clock = clock;
	}

	/** One stored version: the {@code registerVersion} arguments plus which FHIR resource it holds. */
	public record ImportedVersion(Bytes32 versionId, Bytes32 ciphertextDigest, Bytes32 replacesVersionId,
			String resourceType, String sourceResource) {
	}

	/** Imports every clinical resource of {@code bundle} as a new version owned by {@code owner}. */
	public List<ImportedVersion> importBundle(EvmAddress owner, JsonNode bundle) {
		Prepared prepared = prepare(owner, bundle);
		List<ImportedVersion> out = new ArrayList<>();
		for (PreparedRecord r : prepared.records()) {
			out.add(store(owner, r, null));
		}
		log.info("Imported {} record version(s) for {}", out.size(), owner);
		return out;
	}

	/**
	 * Stores a correction (S11, FR-15): {@code bundle} holds the Patient and exactly one clinical resource of
	 * the same type as {@code replaces}. The earlier version is not changed.
	 */
	public ImportedVersion importCorrection(EvmAddress owner, JsonNode bundle, Bytes32 replaces) {
		Prepared prepared = prepare(owner, bundle);
		if (prepared.records().size() != 1) {
			throw new ValidationFailedException("a correction bundle must contain exactly one clinical resource");
		}
		ImportedVersion stored = store(owner, prepared.records().get(0), replaces);
		log.info("Stored correction {} for {}", stored.versionId(), owner);
		return stored;
	}

	void setBeforeShapes(UnaryOperator<Model> seam) {
		this.beforeShapes = seam == null ? UnaryOperator.identity() : seam;
	}

	private record PreparedRecord(JsonNode resource, String resourceType, String sourceResource, byte[] payload) {
	}

	private record Prepared(String patientId, List<PreparedRecord> records) {
	}

	/** Steps 1–3: everything that can reject the bundle, before any storage. */
	private Prepared prepare(EvmAddress owner, JsonNode bundle) {
		if (bundle == null || !bundle.isObject() || !"Bundle".equals(FhirImportValidator.text(bundle.get("resourceType")))
				|| !bundle.has("entry") || !bundle.get("entry").isArray()) {
			throw new ValidationFailedException("body must be a FHIR Bundle with an entry array");
		}
		LocalDate today = LocalDate.now(clock.withZone(ZoneOffset.UTC));
		List<Violation> violations = validator.validate(bundle, today);
		if (!violations.isEmpty()) {
			throw new ImportRejectedException(violations.stream()
					.map(v -> new ImportError(v.rule(), v.field(), v.message())).toList());
		}
		List<JsonNode> resources = FhirImportValidator.resources(bundle);
		List<JsonNode> patientsInBundle = resources.stream()
				.filter(r -> "Patient".equals(FhirImportValidator.text(r.get("resourceType")))).toList();
		if (patientsInBundle.size() != 1) {
			throw new ValidationFailedException("bundle must contain exactly one Patient");
		}
		JsonNode patient = patientsInBundle.get(0);
		String patientId = patient.get("id").asString();
		List<JsonNode> clinical = resources.stream().filter(r -> r != patient).toList();
		if (clinical.isEmpty()) {
			throw new ValidationFailedException("bundle contains no clinical resources");
		}

		Model check = ModelFactory.createDefaultModel().add(mapper.mapPatient(patient, false));
		for (int i = 0; i < clinical.size(); i++) {
			check.add(mapper.mapRecord(clinical.get(i), FhirRdfMapper.versionIri(provisionalHex(i))));
		}
		List<ShapeViolation> shapeViolations = shapes.validate(beforeShapes.apply(check));
		if (!shapeViolations.isEmpty()) {
			throw new ImportRejectedException(shapeViolations.stream()
					.map(v -> new ImportError("SHACL", (v.shape() + " " + v.path()).trim(), v.message())).toList());
		}

		// Only a fully valid bundle may bind a wallet to its patient; a foreign patient stops here, before storage.
		patients.requireOrBind(owner, patientId);

		Model patientNode = mapper.mapPatient(patient, false);
		List<PreparedRecord> records = new ArrayList<>();
		for (JsonNode r : clinical) {
			String rt = r.get("resourceType").asString();
			Model record = ModelFactory.createDefaultModel().add(patientNode).add(mapper.mapRecord(r, FhirRdfMapper.THIS_VERSION));
			records.add(new PreparedRecord(r, rt, rt + "/" + r.get("id").asString(), payload(r, record)));
		}
		return new Prepared(patientId, records);
	}

	private ImportedVersion store(EvmAddress owner, PreparedRecord r, Bytes32 replaces) {
		StoredVersion stored = storage.store(owner, r.payload(), r.resourceType(), FhirRdfMapper.MAPPING_VERSION, replaces);
		return new ImportedVersion(stored.versionId(), stored.ciphertextDigest(), stored.replacesVersionId(),
				r.resourceType(), r.sourceResource());
	}

	/** D17 payload: {@code {"mappingVersion", "fhirResource", "rdfTurtle"}} as UTF-8 JSON. */
	private byte[] payload(JsonNode resource, Model record) {
		StringWriter turtle = new StringWriter();
		RDFDataMgr.write(turtle, record, Lang.TURTLE);
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("mappingVersion", FhirRdfMapper.MAPPING_VERSION);
		body.put("fhirResource", resource);
		body.put("rdfTurtle", turtle.toString());
		return json.writeValueAsString(body).getBytes(StandardCharsets.UTF_8);
	}

	/** A syntactically valid but never-registered version IRI, used only while checking shapes. */
	private static String provisionalHex(int index) {
		return HexFormat.of().formatHex(
				Digests.sha256(("CareConsent:ImportCheck:v1:" + index).getBytes(StandardCharsets.UTF_8)).toBytes());
	}

	/** Decodes a stored payload; used when loading a record for its owner or for a query. */
	public static ObjectNode readPayload(byte[] plaintext) {
		JsonNode node = JsonMapper.builder().build().readTree(plaintext);
		if (!node.isObject() || !node.has("fhirResource") || !node.has("rdfTurtle")) {
			throw new com.careconsent.gateway.crypto.IntegrityException("record payload is not a mapped FHIR record");
		}
		return (ObjectNode) node;
	}
}
