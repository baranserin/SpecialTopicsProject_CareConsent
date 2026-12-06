package com.careconsent.gateway.access;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/** The {@code access_request} and {@code research_terms} tables (schema.sql). */
@Repository
public class AccessRequestRepository {

	private static final String REQUEST_COLUMNS = "request_id, clinician_address, patient_address, version_ids, "
			+ "requested_days, requested_at, state, grant_id, decided_at";

	private static final String TERMS_COLUMNS = "request_id, researcher_address, patient_address, scope_commitment, "
			+ "study_purpose, fields, created_at";

	private final JdbcClient jdbc;

	public AccessRequestRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	// --- clinical access requests ------------------------------------------------------------------

	public void insert(AccessRequest r) {
		jdbc.sql("INSERT INTO access_request (" + REQUEST_COLUMNS + ") VALUES (:id, :clinician, :patient, :versions, "
				+ ":days, :at, :state, NULL, NULL)")
				.param("id", r.requestId().toBytes())
				.param("clinician", r.clinician().value())
				.param("patient", r.patient().value())
				.param("versions", ScopeManifest.encode(r.versionIds()))
				.param("days", r.requestedDays())
				.param("at", utc(r.requestedAt()))
				.param("state", r.state().name())
				.update();
	}

	public Optional<AccessRequest> find(Bytes32 requestId) {
		return jdbc.sql("SELECT " + REQUEST_COLUMNS + " FROM access_request WHERE request_id = :id")
				.param("id", requestId.toBytes())
				.query(AccessRequestRepository::mapRequest)
				.optional();
	}

	public List<AccessRequest> findByPatient(EvmAddress patient) {
		return jdbc.sql("SELECT " + REQUEST_COLUMNS + " FROM access_request WHERE patient_address = :a "
				+ "ORDER BY requested_at, request_id")
				.param("a", patient.value())
				.query(AccessRequestRepository::mapRequest)
				.list();
	}

	public List<AccessRequest> findByClinician(EvmAddress clinician) {
		return jdbc.sql("SELECT " + REQUEST_COLUMNS + " FROM access_request WHERE clinician_address = :a "
				+ "ORDER BY requested_at, request_id")
				.param("a", clinician.value())
				.query(AccessRequestRepository::mapRequest)
				.list();
	}

	/**
	 * Moves a pending request to {@code state}; only one decision can ever win.
	 *
	 * @return false if the request was no longer pending
	 */
	public boolean decide(Bytes32 requestId, AccessRequest.State state, Bytes32 grantId, Instant at) {
		return jdbc.sql("UPDATE access_request SET state = :state, grant_id = :grant, decided_at = :at "
				+ "WHERE request_id = :id AND state = 'PENDING'")
				.param("state", state.name())
				.param("grant", grantId == null ? null : grantId.toBytes())
				.param("at", utc(at))
				.param("id", requestId.toBytes())
				.update() == 1;
	}

	public boolean grantLinked(Bytes32 grantId) {
		return jdbc.sql("SELECT COUNT(*) FROM access_request WHERE grant_id = :g").param("g", grantId.toBytes())
				.query(Long.class).single() > 0;
	}

	// --- research terms -----------------------------------------------------------------------------

	/** @return false if terms for this request already exist (nothing is changed) */
	public boolean insertTerms(ResearchTerms t) {
		if (findTerms(t.requestId()).isPresent()) {
			return false;
		}
		jdbc.sql("INSERT INTO research_terms (" + TERMS_COLUMNS + ") VALUES (:id, :researcher, :patient, :scope, "
				+ ":purpose, :fields, :at)")
				.param("id", t.requestId().toBytes())
				.param("researcher", t.researcher().value())
				.param("patient", t.patient().value())
				.param("scope", t.scopeCommitment().toBytes())
				.param("purpose", t.studyPurpose())
				.param("fields", String.join(",", t.fields()))
				.param("at", utc(t.createdAt()))
				.update();
		return true;
	}

	public Optional<ResearchTerms> findTerms(Bytes32 requestId) {
		return jdbc.sql("SELECT " + TERMS_COLUMNS + " FROM research_terms WHERE request_id = :id")
				.param("id", requestId.toBytes())
				.query(AccessRequestRepository::mapTerms)
				.optional();
	}

	public List<ResearchTerms> findTermsByPatient(EvmAddress patient) {
		return jdbc.sql("SELECT " + TERMS_COLUMNS + " FROM research_terms WHERE patient_address = :a "
				+ "ORDER BY created_at, request_id")
				.param("a", patient.value())
				.query(AccessRequestRepository::mapTerms)
				.list();
	}

	public List<ResearchTerms> findTermsByResearcher(EvmAddress researcher) {
		return jdbc.sql("SELECT " + TERMS_COLUMNS + " FROM research_terms WHERE researcher_address = :a "
				+ "ORDER BY created_at, request_id")
				.param("a", researcher.value())
				.query(AccessRequestRepository::mapTerms)
				.list();
	}

	private static OffsetDateTime utc(Instant at) {
		return at == null ? null : OffsetDateTime.ofInstant(at, ZoneOffset.UTC);
	}

	private static Instant instant(ResultSet rs, String column) throws SQLException {
		OffsetDateTime t = rs.getObject(column, OffsetDateTime.class);
		return t == null ? null : t.toInstant();
	}

	private static AccessRequest mapRequest(ResultSet rs, int row) throws SQLException {
		byte[] grant = rs.getBytes("grant_id");
		return new AccessRequest(Bytes32.of(rs.getBytes("request_id")), EvmAddress.of(rs.getString("clinician_address")),
				EvmAddress.of(rs.getString("patient_address")), ScopeManifest.decode(rs.getBytes("version_ids")),
				rs.getInt("requested_days"), instant(rs, "requested_at"), AccessRequest.State.valueOf(rs.getString("state")),
				grant == null ? null : Bytes32.of(grant), instant(rs, "decided_at"));
	}

	private static ResearchTerms mapTerms(ResultSet rs, int row) throws SQLException {
		return new ResearchTerms(Bytes32.of(rs.getBytes("request_id")), EvmAddress.of(rs.getString("researcher_address")),
				EvmAddress.of(rs.getString("patient_address")), Bytes32.of(rs.getBytes("scope_commitment")),
				rs.getString("study_purpose"), Arrays.asList(rs.getString("fields").split(",")),
				instant(rs, "created_at"));
	}
}
