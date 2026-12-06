package com.careconsent.gateway.records;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.apache.jena.rdf.model.Model;
import org.apache.jena.rdf.model.Statement;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.chain.AnchoredVersion;
import com.careconsent.gateway.chain.VersionAnchors;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.manifest.StorageManifestEntry;
import com.careconsent.gateway.manifest.StorageManifestRepository;
import com.careconsent.gateway.semantic.FhirImportValidator;
import com.careconsent.gateway.semantic.FhirRdfMapper;
import com.careconsent.gateway.semantic.HealthRecordImporter;
import com.careconsent.gateway.semantic.ShapesCheck;
import com.careconsent.gateway.storage.StoragePipeline;

import tools.jackson.databind.JsonNode;

/**
 * A patient's own records, in the shape of {@code HealthRecord} / {@code HealthRecordVersion} in
 * {@code frontend/src/types/models.ts}.
 *
 * <p>Clinical fields ({@code summary}, {@code status}, {@code recordedAt}) exist only inside the encrypted
 * payload, so each version is loaded through the {@link StoragePipeline} with full verification (manifest
 * digest, on-chain registration by this owner with the same digest) before anything is shown. A version the
 * wallet has not registered yet is listed as {@code pending} without clinical fields; one whose stored
 * bytes fail verification is listed as {@code integrity-failure}, also without content. No CID is ever
 * returned. Versions are grouped into records along their correction chain ({@code replacesVersionId}).
 */
@Service
public class RecordsService {

	private static final Logger log = LoggerFactory.getLogger(RecordsService.class);

	static final String SOURCE = "Imported FHIR bundle";

	private final StorageManifestRepository manifest;

	private final StoragePipeline storage;

	private final VersionAnchors anchors;

	private final Map<String, String> conceptLabels = new HashMap<>();

	public RecordsService(StorageManifestRepository manifest, StoragePipeline storage, VersionAnchors anchors,
			ShapesCheck shapes) {
		this.manifest = manifest;
		this.storage = storage;
		this.anchors = anchors;
		Model catalogue = shapes.catalogue();
		for (Statement s : catalogue.listStatements(null, catalogue.createProperty(FhirRdfMapper.NS, "label"),
				(org.apache.jena.rdf.model.RDFNode) null).toList()) {
			conceptLabels.put(s.getSubject().getURI(), s.getString());
		}
	}

	/** {@code registered} = anchored by this owner with this digest; {@code pending} = not registered yet. */
	public enum Registration {
		REGISTERED, PENDING, MISMATCH, INTEGRITY_FAILURE;

		public String wireName() {
			return name().toLowerCase(Locale.ROOT).replace('_', '-');
		}
	}

	public record VersionView(String versionId, String owner, String ciphertextDigest, String replacesVersionId,
			long registeredAt, boolean retired, String resourceType, String recordedAt, String status, String summary,
			String source, String registration) {
	}

	public record RecordView(String recordKey, String resourceType, String title, List<VersionView> versions) {
	}

	public record RegistrationView(String versionId, String resourceType, String ciphertextDigest,
			String replacesVersionId, boolean registered, boolean ownerMatches, boolean digestMatches, boolean retired,
			long registeredAt) {
	}

	public List<RecordView> list(EvmAddress owner) {
		List<StorageManifestEntry> entries = manifest.findByOwner(owner);
		Map<Bytes32, StorageManifestEntry> byId = new HashMap<>();
		entries.forEach(e -> byId.put(e.versionId(), e));

		Map<Bytes32, List<VersionView>> grouped = new LinkedHashMap<>();
		Map<Bytes32, String> titles = new HashMap<>();
		for (StorageManifestEntry entry : entries) {
			Bytes32 root = rootOf(entry, byId);
			Loaded loaded = load(entry);
			grouped.computeIfAbsent(root, k -> new ArrayList<>()).add(loaded.view());
			if (loaded.title() != null) {
				titles.put(root, loaded.title());
			}
		}
		List<RecordView> records = new ArrayList<>();
		grouped.forEach((root, versions) -> {
			String resourceType = byId.get(root).resourceType();
			records.add(new RecordView(root.toHex(), resourceType,
					titles.getOrDefault(root, resourceType + " (awaiting registration)"), versions));
		});
		return records;
	}

	/** Registration state of one of the owner's versions; another owner's or an unknown version is denied alike. */
	public RegistrationView registration(EvmAddress owner, Bytes32 versionId) {
		StorageManifestEntry entry = manifest.findByVersionId(versionId).filter(e -> e.owner().equals(owner))
				.orElseThrow(NotYourVersionException::new);
		Optional<AnchoredVersion> anchored = anchors.anchoredVersion(versionId);
		return new RegistrationView(versionId.toHex(), entry.resourceType(), entry.ciphertextDigest().toHex(),
				entry.replacesVersionId().toHex(), anchored.isPresent(),
				anchored.map(a -> a.owner().equals(owner)).orElse(false),
				anchored.map(a -> a.ciphertextDigest().equals(entry.ciphertextDigest())).orElse(false),
				anchored.map(AnchoredVersion::retired).orElse(false),
				anchored.map(AnchoredVersion::registeredAt).orElse(0L));
	}

	private record Loaded(VersionView view, String title) {
	}

	private Loaded load(StorageManifestEntry entry) {
		Optional<AnchoredVersion> anchored = anchors.anchoredVersion(entry.versionId());
		if (anchored.isEmpty()) {
			return new Loaded(bare(entry, null, Registration.PENDING), null);
		}
		AnchoredVersion a = anchored.get();
		if (!a.owner().equals(entry.owner()) || !a.ciphertextDigest().equals(entry.ciphertextDigest())) {
			return new Loaded(bare(entry, a, Registration.MISMATCH), null);
		}
		JsonNode fhir;
		try {
			fhir = HealthRecordImporter.readPayload(storage.load(entry.versionId()).plaintext()).get("fhirResource");
		}
		catch (IntegrityException ex) {
			log.warn("Version {} failed verification while listing: {}", entry.versionId(), ex.getMessage());
			return new Loaded(bare(entry, a, Registration.INTEGRITY_FAILURE), null);
		}
		String label = label(fhir);
		VersionView view = new VersionView(entry.versionId().toHex(), entry.owner().value(),
				entry.ciphertextDigest().toHex(), entry.replacesVersionId().toHex(), a.registeredAt(), a.retired(),
				entry.resourceType(), text(FhirImportValidator.path(fhir, "meta.lastUpdated")), status(fhir),
				summary(fhir, label), SOURCE + " (" + entry.resourceType() + "/" + text(fhir.get("id")) + ")",
				Registration.REGISTERED.wireName());
		return new Loaded(view, label);
	}

	private static VersionView bare(StorageManifestEntry entry, AnchoredVersion a, Registration registration) {
		return new VersionView(entry.versionId().toHex(), entry.owner().value(), entry.ciphertextDigest().toHex(),
				entry.replacesVersionId().toHex(), a == null ? 0 : a.registeredAt(), a != null && a.retired(),
				entry.resourceType(), null, null, "", SOURCE, registration.wireName());
	}

	private static Bytes32 rootOf(StorageManifestEntry entry, Map<Bytes32, StorageManifestEntry> byId) {
		StorageManifestEntry cur = entry;
		for (int guard = 0; guard < 1000 && !cur.replacesVersionId().isZero(); guard++) {
			StorageManifestEntry prev = byId.get(cur.replacesVersionId());
			if (prev == null) {
				break;
			}
			cur = prev;
		}
		return cur.versionId();
	}

	private String label(JsonNode fhir) {
		String rt = text(fhir.get("resourceType"));
		JsonNode concept = "MedicationStatement".equals(rt) ? fhir.get("medicationCodeableConcept") : fhir.get("code");
		String iri = FhirRdfMapper.conceptIri(concept);
		return iri == null ? rt : conceptLabels.getOrDefault(iri, rt);
	}

	private static String status(JsonNode fhir) {
		String rt = text(fhir.get("resourceType"));
		if ("Condition".equals(rt) || "AllergyIntolerance".equals(rt)) {
			String clinical = text(FhirImportValidator.path(fhir, "clinicalStatus.coding.code"));
			String verification = text(FhirImportValidator.path(fhir, "verificationStatus.coding.code"));
			return verification == null ? clinical : clinical + " · " + verification;
		}
		return text(fhir.get("status"));
	}

	private static String summary(JsonNode fhir, String label) {
		String rt = text(fhir.get("resourceType"));
		return switch (rt == null ? "" : rt) {
			case "MedicationStatement" -> {
				String start = text(FhirImportValidator.path(fhir, "effectivePeriod.start"));
				String end = text(FhirImportValidator.path(fhir, "effectivePeriod.end"));
				yield label + ", " + start + " → " + (end == null ? "ongoing" : end) + ".";
			}
			case "Condition" -> {
				String onset = text(fhir.get("onsetDateTime"));
				yield label + (onset == null ? "." : ", onset " + onset + ".");
			}
			case "Observation" -> {
				JsonNode q = fhir.get("valueQuantity");
				String value = q == null ? "" : ": " + q.get("value").toString() + " " + text(q.get("unit"));
				yield label + value + " at " + text(fhir.get("effectiveDateTime")) + ".";
			}
			default -> label + ".";
		};
	}

	private static String text(JsonNode node) {
		return node == null || node.isNull() ? null : node.isString() ? node.asString() : node.toString();
	}
}
