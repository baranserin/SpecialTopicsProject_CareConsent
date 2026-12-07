package com.careconsent.gateway.manifest;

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

/**
 * Reads and writes the {@code storage_manifest} table (schema.sql).
 *
 * <p>Rows are append-only: a stored version is never edited, a correction is a new row that points
 * at its predecessor (FR-15, S11). The only mutable column is {@code retired}, which later phases set
 * when the patient retires a version on chain. Database failures surface as Spring's
 * {@code DataAccessException} and are reported as {@code UNAVAILABLE}.
 */
@Repository
public class StorageManifestRepository {

	private static final String COLUMNS = "version_id, owner_address, resource_type, replaces_version_id, "
			+ "cid_encrypted, wrapped_key, ciphertext_digest, mapping_version, created_at, retired";

	private final JdbcClient jdbc;

	public StorageManifestRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	/** Adds a new version. Fails if the versionId already exists or the predecessor is missing. */
	public void insert(StorageManifestEntry entry) {
		jdbc.sql("INSERT INTO storage_manifest (" + COLUMNS + ") VALUES (:versionId, :owner, :resourceType, "
				+ ":replacesVersionId, :cidEncrypted, :wrappedKey, :digest, :mappingVersion, :createdAt, :retired)")
				.param("versionId", entry.versionId().toBytes())
				.param("owner", entry.owner().value())
				.param("resourceType", entry.resourceType())
				.param("replacesVersionId", entry.isCorrection() ? entry.replacesVersionId().toBytes() : null)
				.param("cidEncrypted", entry.cidEncrypted())
				.param("wrappedKey", entry.wrappedKey())
				.param("digest", entry.ciphertextDigest().toBytes())
				.param("mappingVersion", entry.mappingVersion())
				.param("createdAt", OffsetDateTime.ofInstant(entry.createdAt(), ZoneOffset.UTC))
				.param("retired", entry.retired())
				.update();
	}

	public Optional<StorageManifestEntry> findByVersionId(Bytes32 versionId) {
		return jdbc.sql("SELECT " + COLUMNS + " FROM storage_manifest WHERE version_id = :versionId")
				.param("versionId", versionId.toBytes())
				.query(StorageManifestRepository::map)
				.optional();
	}

	/** Every version stored for {@code owner}, oldest first. */
	public List<StorageManifestEntry> findByOwner(EvmAddress owner) {
		return jdbc.sql("SELECT " + COLUMNS + " FROM storage_manifest WHERE owner_address = :owner "
				+ "ORDER BY created_at, version_id")
				.param("owner", owner.value())
				.query(StorageManifestRepository::map)
				.list();
	}

	public long count() {
		return jdbc.sql("SELECT COUNT(*) FROM storage_manifest").query(Long.class).single();
	}

	private static StorageManifestEntry map(ResultSet rs, int row) throws SQLException {
		byte[] replaces = rs.getBytes("replaces_version_id");
		return new StorageManifestEntry(
				Bytes32.of(rs.getBytes("version_id")),
				EvmAddress.of(rs.getString("owner_address")),
				rs.getString("resource_type"),
				replaces == null ? Bytes32.ZERO : Bytes32.of(replaces),
				rs.getBytes("cid_encrypted"),
				rs.getBytes("wrapped_key"),
				Bytes32.of(rs.getBytes("ciphertext_digest")),
				rs.getString("mapping_version"),
				rs.getObject("created_at", OffsetDateTime.class).toInstant(),
				rs.getBoolean("retired"));
	}
}
