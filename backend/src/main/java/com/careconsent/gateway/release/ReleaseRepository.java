package com.careconsent.gateway.release;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.release.ReleaseRecord.AnchorState;
import com.careconsent.gateway.release.ReleaseRecord.Delivery;
import com.careconsent.gateway.release.ReleaseRecord.Kind;
import com.careconsent.gateway.release.ReleaseRecord.Settlement;

/** The {@code release_receipt} table (schema.sql). The sealed receipt bytes are written once and never changed. */
@Repository
public class ReleaseRepository {

	private static final String COLUMNS = "release_id, kind, patient_address, grantee_address, grant_id, purpose, "
			+ "request_id, encrypted_receipt, receipt_commitment, anchor_state, anchor_block, anchor_tx, delivery_status, "
			+ "settlement_state, settlement_tx, created_at";

	private final JdbcClient jdbc;

	public ReleaseRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public void insert(ReleaseRecord r) {
		jdbc.sql("INSERT INTO release_receipt (" + COLUMNS + ") VALUES (:id, :kind, :patient, :grantee, :grant, :purpose, "
				+ ":request, :receipt, :commitment, :anchor, NULL, NULL, NULL, :settlement, NULL, :at)")
				.param("id", r.releaseId().toBytes())
				.param("kind", r.kind().name())
				.param("patient", r.patient().value())
				.param("grantee", r.grantee().value())
				.param("grant", r.grantId().toBytes())
				.param("purpose", r.purpose())
				.param("request", r.requestId() == null ? null : r.requestId().toBytes())
				.param("receipt", r.encryptedReceipt())
				.param("commitment", r.receiptCommitment().toBytes())
				.param("anchor", r.anchorState().name())
				.param("settlement", r.settlementState() == null ? null : r.settlementState().name())
				.param("at", OffsetDateTime.ofInstant(r.createdAt(), ZoneOffset.UTC))
				.update();
	}

	public void anchored(Bytes32 releaseId, long block, Bytes32 tx) {
		jdbc.sql("UPDATE release_receipt SET anchor_state = 'ANCHORED', anchor_block = :block, anchor_tx = :tx, "
				+ "delivery_status = COALESCE(delivery_status, 'DELIVERY_UNCONFIRMED') WHERE release_id = :id")
				.param("block", block)
				.param("tx", tx == null ? null : tx.toBytes())
				.param("id", releaseId.toBytes())
				.update();
	}

	public void anchorFailed(Bytes32 releaseId, AnchorState state) {
		jdbc.sql("UPDATE release_receipt SET anchor_state = :state, delivery_status = 'NOT_SENT' WHERE release_id = :id "
				+ "AND anchor_state <> 'ANCHORED'")
				.param("state", state.name())
				.param("id", releaseId.toBytes())
				.update();
	}

	/** An unconfirmed anchor that the chain turns out to hold after all; nothing was sent for it. */
	public void anchorFoundLater(Bytes32 releaseId) {
		jdbc.sql("UPDATE release_receipt SET anchor_state = 'ANCHORED' WHERE release_id = :id AND anchor_state = 'UNCONFIRMED'")
				.param("id", releaseId.toBytes())
				.update();
	}

	public void delivery(Bytes32 releaseId, Delivery status) {
		jdbc.sql("UPDATE release_receipt SET delivery_status = :status WHERE release_id = :id")
				.param("status", status.name())
				.param("id", releaseId.toBytes())
				.update();
	}

	public void settlement(Bytes32 releaseId, Settlement state, Bytes32 tx) {
		jdbc.sql("UPDATE release_receipt SET settlement_state = :state, settlement_tx = COALESCE(:tx, settlement_tx) "
				+ "WHERE release_id = :id")
				.param("state", state.name())
				.param("tx", tx == null ? null : tx.toBytes())
				.param("id", releaseId.toBytes())
				.update();
	}

	public Optional<ReleaseRecord> find(Bytes32 releaseId) {
		return jdbc.sql("SELECT " + COLUMNS + " FROM release_receipt WHERE release_id = :id")
				.param("id", releaseId.toBytes())
				.query(ReleaseRepository::map)
				.optional();
	}

	/** The patient's release attempts that reached the chain step, newest first. */
	public List<ReleaseRecord> findAnchorAttemptsByPatient(EvmAddress patient) {
		return jdbc.sql("SELECT " + COLUMNS + " FROM release_receipt WHERE patient_address = :p "
				+ "AND anchor_state IN ('ANCHORED', 'UNCONFIRMED') ORDER BY created_at DESC, release_id")
				.param("p", patient.value())
				.query(ReleaseRepository::map)
				.list();
	}

	/**
	 * Whether {@code grantId} is already bound to a non-rejected research release for a different request.
	 * Prevents one Research grant from being reused across multiple independent requests with the same scope.
	 */
	public boolean researchGrantBoundToOtherRequest(Bytes32 grantId, Bytes32 requestId) {
		Integer count = jdbc.sql("SELECT COUNT(*) FROM release_receipt WHERE kind = 'RESEARCH' AND grant_id = :grant "
				+ "AND anchor_state IN ('PENDING', 'ANCHORED', 'UNCONFIRMED') "
				+ "AND (request_id IS NULL OR request_id <> :request)")
				.param("grant", grantId.toBytes())
				.param("request", requestId.toBytes())
				.query(Integer.class)
				.single();
		return count != null && count > 0;
	}

	private static ReleaseRecord map(ResultSet rs, int row) throws SQLException {
		byte[] request = rs.getBytes("request_id");
		byte[] anchorTx = rs.getBytes("anchor_tx");
		byte[] settlementTx = rs.getBytes("settlement_tx");
		long block = rs.getLong("anchor_block");
		Long anchorBlock = rs.wasNull() ? null : block;
		String delivery = rs.getString("delivery_status");
		String settlement = rs.getString("settlement_state");
		return new ReleaseRecord(Bytes32.of(rs.getBytes("release_id")), Kind.valueOf(rs.getString("kind")),
				EvmAddress.of(rs.getString("patient_address")), EvmAddress.of(rs.getString("grantee_address")),
				Bytes32.of(rs.getBytes("grant_id")), rs.getInt("purpose"), request == null ? null : Bytes32.of(request),
				rs.getBytes("encrypted_receipt"), Bytes32.of(rs.getBytes("receipt_commitment")),
				AnchorState.valueOf(rs.getString("anchor_state")), anchorBlock, anchorTx == null ? null : Bytes32.of(anchorTx),
				delivery == null ? null : Delivery.valueOf(delivery), settlement == null ? null : Settlement.valueOf(settlement),
				settlementTx == null ? null : Bytes32.of(settlementTx),
				rs.getObject("created_at", OffsetDateTime.class).toInstant());
	}
}
