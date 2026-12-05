package com.careconsent.gateway.records;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.careconsent.gateway.api.ValidationFailedException;
import com.careconsent.gateway.auth.WalletSession;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.records.RecordsService.RecordView;
import com.careconsent.gateway.records.RecordsService.RegistrationView;
import com.careconsent.gateway.semantic.HealthRecordImporter;
import com.careconsent.gateway.semantic.HealthRecordImporter.ImportedVersion;

import tools.jackson.databind.JsonNode;

/**
 * The patient's records (UC-02, UC-03; FR-03…FR-08, FR-15). Patients only, and only their own data: the
 * owner is always the signed-in wallet, never a request field.
 *
 * <p>An import returns the {@code registerVersion(versionId, ciphertextDigest, replacesVersionId)}
 * arguments for each stored version; the patient's wallet then registers them on chain. Until it does,
 * the versions are listed as {@code pending} and are never released.
 */
@RestController
@RequestMapping("/api/records")
@PreAuthorize("hasRole('PATIENT')")
public class RecordsController {

	private final HealthRecordImporter importer;

	private final RecordsService records;

	public RecordsController(HealthRecordImporter importer, RecordsService records) {
		this.importer = importer;
		this.records = records;
	}

	/** What the wallet signs for one stored version, plus which FHIR resource it holds. */
	public record ImportedVersionResponse(String versionId, String ciphertextDigest, String replacesVersionId,
			String resourceType, String sourceResource) {

		static ImportedVersionResponse of(ImportedVersion v) {
			return new ImportedVersionResponse(v.versionId().toHex(), v.ciphertextDigest().toHex(),
					v.replacesVersionId().toHex(), v.resourceType(), v.sourceResource());
		}
	}

	/** Body: a FHIR R4 Bundle with exactly one Patient and at least one clinical resource. */
	@PostMapping("/import")
	public List<ImportedVersionResponse> importBundle(@AuthenticationPrincipal WalletSession session,
			@RequestBody JsonNode bundle) {
		return importer.importBundle(session.address(), bundle).stream().map(ImportedVersionResponse::of).toList();
	}

	/** Body: a Bundle with the Patient and exactly one resource of the same type as {@code versionId}. */
	@PostMapping("/versions/{versionId}/corrections")
	public ImportedVersionResponse correct(@AuthenticationPrincipal WalletSession session,
			@PathVariable String versionId, @RequestBody JsonNode bundle) {
		return ImportedVersionResponse.of(importer.importCorrection(session.address(), bundle, parse(versionId)));
	}

	@GetMapping
	public List<RecordView> list(@AuthenticationPrincipal WalletSession session) {
		return records.list(session.address());
	}

	@GetMapping("/versions/{versionId}/registration")
	public RegistrationView registration(@AuthenticationPrincipal WalletSession session, @PathVariable String versionId) {
		return records.registration(session.address(), parse(versionId));
	}

	private static Bytes32 parse(String versionId) {
		try {
			return Bytes32.fromHex(versionId).requireNonZero();
		}
		catch (IllegalArgumentException ex) {
			throw new ValidationFailedException("versionId must be 0x followed by 64 hex digits, not zero");
		}
	}
}
