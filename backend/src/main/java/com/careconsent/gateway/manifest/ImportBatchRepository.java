package com.careconsent.gateway.manifest;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * Tracks per-resource progress of an accepted bundle import so that an interrupted import can be
 * retried safely without creating duplicate versions (IR-04).
 *
 * <p>Rows store only opaque identifiers ({@code import_key} derived via KEK HMAC, {@code owner_address},
 * {@code resource_index}, {@code version_id}, and timestamp) — never clinical values, CIDs, or keys.
 */
@Repository
public class ImportBatchRepository {

	private final JdbcClient jdbc;

	public ImportBatchRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** Previously stored {@code resourceIndex -> versionId} entries for this owner's batch, in index order. */
	public Map<Integer, Bytes32> findByImportKey(EvmAddress owner, Bytes32 importKey) {
		Map<Integer, Bytes32> out = new LinkedHashMap<>();
		jdbc.sql("SELECT resource_index, version_id FROM import_batch "
				+ "WHERE import_key = :importKey AND owner_address = :owner ORDER BY resource_index")
				.param("importKey", importKey.toBytes())
				.param("owner", owner.value())
				.query((rs, rowNum) -> Map.entry(rs.getInt("resource_index"), Bytes32.of(rs.getBytes("version_id"))))
				.list()
				.forEach(e -> out.put(e.getKey(), e.getValue()));
		return out;
	}

	/** Records (or updates if a stale checkpoint row remained) one stored resource of the batch. */
	public void record(Bytes32 importKey, EvmAddress owner, int resourceIndex, Bytes32 versionId, Instant createdAt) {
		OffsetDateTime ts = OffsetDateTime.ofInstant(createdAt, ZoneOffset.UTC);
		int updated = jdbc.sql("UPDATE import_batch SET version_id = :versionId, created_at = :createdAt "
				+ "WHERE import_key = :importKey AND owner_address = :owner AND resource_index = :resourceIndex")
				.param("versionId", versionId.toBytes())
				.param("createdAt", ts)
				.param("importKey", importKey.toBytes())
				.param("owner", owner.value())
				.param("resourceIndex", resourceIndex)
				.update();
		if (updated == 0) {
			jdbc.sql("INSERT INTO import_batch (import_key, owner_address, resource_index, version_id, created_at) "
					+ "VALUES (:importKey, :owner, :resourceIndex, :versionId, :createdAt)")
					.param("importKey", importKey.toBytes())
					.param("owner", owner.value())
					.param("resourceIndex", resourceIndex)
					.param("versionId", versionId.toBytes())
					.param("createdAt", ts)
					.update();
		}
	}

	/**
	 * Removes an already-settled batch checkpoint when every version from that earlier import has been
	 * confirmed on chain and the patient intentionally starts a new repeat import (TC-STO-001 repeat pair).
	 */
	public void deleteBatch(EvmAddress owner, Bytes32 importKey) {
		jdbc.sql("DELETE FROM import_batch WHERE import_key = :importKey AND owner_address = :owner")
				.param("importKey", importKey.toBytes())
				.param("owner", owner.value())
				.update();
	}
}
