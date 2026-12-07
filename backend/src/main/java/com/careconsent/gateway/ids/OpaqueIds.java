package com.careconsent.gateway.ids;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import com.careconsent.gateway.crypto.Digests;

/**
 * Generates the opaque {@code bytes32} identifiers defined in contract-interface.md §3.1:
 * {@code sha256("<domain prefix>" || uuid)}.
 *
 * <p>The input is only a random UUID, so an identifier never encodes a name, national ID or clinical
 * value. The domain prefixes keep version, release and request identifiers apart even if two UUIDs
 * ever collided. The version construction matches {@code semantic/tools/semref.py}.
 */
public final class OpaqueIds {

	static final String VERSION_PREFIX = "CareConsent:Version:v1:";
	static final String RELEASE_PREFIX = "CareConsent:Release:v1:";
	static final String RESEARCH_REQUEST_PREFIX = "CareConsent:ResearchRequest:v1:";
	static final String ACCESS_REQUEST_PREFIX = "CareConsent:AccessRequest:v1:";

	private OpaqueIds() {
	}

	public static Bytes32 newVersionId() {
		return versionIdFor(UUID.randomUUID().toString());
	}

	public static Bytes32 newReleaseId() {
		return releaseIdFor(UUID.randomUUID().toString());
	}

	public static Bytes32 newRequestId() {
		return requestIdFor(UUID.randomUUID().toString());
	}

	/** Deterministic form, for fixtures and test vectors (e.g. {@code "fixture:<label>"} as in semref.py). */
	public static Bytes32 versionIdFor(String uuid) {
		return derive(VERSION_PREFIX, uuid);
	}

	public static Bytes32 releaseIdFor(String uuid) {
		return derive(RELEASE_PREFIX, uuid);
	}

	public static Bytes32 requestIdFor(String uuid) {
		return derive(RESEARCH_REQUEST_PREFIX, uuid);
	}

	/** An off-chain clinical (treatment) access request; never sent to the chain. */
	public static Bytes32 newAccessRequestId() {
		return derive(ACCESS_REQUEST_PREFIX, UUID.randomUUID().toString());
	}

	private static Bytes32 derive(String prefix, String uuid) {
		if (uuid == null || uuid.isBlank()) {
			throw new IllegalArgumentException("uuid must not be blank");
		}
		// A SHA-256 output of zero is not expected in practice; refuse it rather than hand out the sentinel.
		return Digests.sha256((prefix + uuid).getBytes(StandardCharsets.UTF_8)).requireNonZero();
	}
}
