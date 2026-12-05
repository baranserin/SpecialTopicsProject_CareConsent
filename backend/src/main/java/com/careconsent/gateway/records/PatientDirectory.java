package com.careconsent.gateway.records;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.keys.KeyService;

/**
 * Which synthetic FHIR patient a wallet speaks for (TC-IMP-003: "foreign-owner import is denied").
 *
 * <p>Bindings come from configuration ({@code careconsent.records.patient-bindings}) or are made by a
 * wallet's first accepted import. Either way one wallet has exactly one patient and one patient has
 * exactly one wallet. The table {@code patient_binding} holds the patient id only sealed under the KEK
 * (bound to the owner), plus a domain-separated SHA-256 of it to enforce uniqueness.
 */
@Component
public class PatientDirectory {

	static final String PATIENT_FIELD = "patient-id";

	private final Map<EvmAddress, String> configured;

	private final Map<String, EvmAddress> configuredOwners;

	private final JdbcClient jdbc;

	private final KeyService keys;

	public PatientDirectory(RecordsProperties properties, JdbcClient jdbc, KeyService keys) {
		Map<EvmAddress, String> byOwner = new HashMap<>();
		Map<String, EvmAddress> byPatient = new HashMap<>();
		properties.patientBindings().forEach((address, patient) -> {
			EvmAddress owner = EvmAddress.of(address);
			if (byOwner.put(owner, patient) != null || byPatient.put(patient, owner) != null) {
				throw new IllegalStateException("careconsent.records.patient-bindings must be one-to-one");
			}
		});
		this.configured = Map.copyOf(byOwner);
		this.configuredOwners = Map.copyOf(byPatient);
		this.jdbc = jdbc;
		this.keys = keys;
	}

	/** The patient this wallet is bound to, if any. */
	public Optional<String> patientOf(EvmAddress owner) {
		String fixed = configured.get(owner);
		if (fixed != null) {
			return Optional.of(fixed);
		}
		return jdbc.sql("SELECT patient_sealed FROM patient_binding WHERE owner_address = :owner")
				.param("owner", owner.value())
				.query((rs, i) -> rs.getBytes(1))
				.optional()
				.map(sealed -> new String(keys.openField(PATIENT_FIELD, ownerKey(owner), sealed), StandardCharsets.UTF_8));
	}

	/**
	 * Confirms that {@code owner} may import data of {@code patientId}, binding them on first use.
	 *
	 * @throws ForeignPatientException if either side is already bound to someone else
	 */
	@Transactional
	public void requireOrBind(EvmAddress owner, String patientId) {
		EvmAddress fixedOwner = configuredOwners.get(patientId);
		if (fixedOwner != null || configured.containsKey(owner)) {
			if (!owner.equals(fixedOwner)) {
				throw new ForeignPatientException();
			}
			return;
		}
		Optional<String> bound = patientOf(owner);
		if (bound.isPresent()) {
			if (!bound.get().equals(patientId)) {
				throw new ForeignPatientException();
			}
			return;
		}
		try {
			jdbc.sql("INSERT INTO patient_binding (owner_address, patient_key, patient_sealed) "
					+ "VALUES (:owner, :key, :sealed)")
					.param("owner", owner.value())
					.param("key", patientKey(patientId).toBytes())
					.param("sealed", keys.sealField(PATIENT_FIELD, ownerKey(owner), patientId.getBytes(StandardCharsets.UTF_8)))
					.update();
		}
		catch (DuplicateKeyException ex) {
			throw new ForeignPatientException(); // the patient is bound to another wallet
		}
	}

	private static Bytes32 patientKey(String patientId) {
		return Digests.sha256(("CareConsent:Patient:v1:" + patientId).getBytes(StandardCharsets.UTF_8));
	}

	private static Bytes32 ownerKey(EvmAddress owner) {
		return Digests.sha256(("CareConsent:PatientBinding:v1:" + owner.value()).getBytes(StandardCharsets.UTF_8));
	}
}
