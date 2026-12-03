package com.careconsent.gateway.api;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.storage.LoadedVersion;
import com.careconsent.gateway.storage.StoragePipeline;
import com.careconsent.gateway.storage.StoredVersion;

import tools.jackson.databind.JsonNode;

/**
 * Development-only demonstration of the first encrypted IPFS round trip: stores a synthetic record
 * through the full pipeline, loads it back with verify-before-decrypt, and reports whether the bytes
 * match. Exists only in the {@code dev} profile and only answers loopback callers (SecurityConfig).
 *
 * <p>The response carries the {@code registerVersion} payload and a yes/no result: no CID, no key, and
 * not the decrypted content. The demo loads the version before any wallet could register it, so it
 * verifies against the manifest digest only ({@link StoragePipeline#loadUnanchored}); every real
 * release path also checks the on-chain registration.
 */
@Profile("dev")
@RestController
@RequestMapping("/api/dev/storage")
public class DevStorageController {

	static final String DEFAULT_MAPPING_VERSION = "dev-roundtrip";

	private final StoragePipeline pipeline;

	public DevStorageController(StoragePipeline pipeline) {
		this.pipeline = pipeline;
	}

	/**
	 * @param ownerAddress patient wallet address (use an Anvil development account)
	 * @param resourceType FHIR resource type of the synthetic record
	 * @param mappingVersion optional, defaults to {@value #DEFAULT_MAPPING_VERSION}
	 * @param replacesVersionId optional predecessor, to demonstrate a correction
	 * @param record the synthetic record as a JSON object
	 */
	public record RoundTripRequest(String ownerAddress, String resourceType, String mappingVersion,
			String replacesVersionId, JsonNode record) {
	}

	public record RoundTripResponse(String versionId, String ciphertextDigest, String replacesVersionId,
			int plaintextBytes, boolean roundTripMatches) {
	}

	@PostMapping("/roundtrip")
	public RoundTripResponse roundTrip(@RequestBody RoundTripRequest request) {
		if (request.record() == null || !request.record().isObject()) {
			throw new ValidationFailedException("record must be a JSON object");
		}
		byte[] plaintext = request.record().toString().getBytes(StandardCharsets.UTF_8);
		String mappingVersion = request.mappingVersion() == null ? DEFAULT_MAPPING_VERSION : request.mappingVersion();

		StoredVersion stored = pipeline.store(owner(request.ownerAddress()), plaintext, request.resourceType(),
				mappingVersion, replaces(request.replacesVersionId()));
		LoadedVersion loaded = pipeline.loadUnanchored(stored.versionId());

		return new RoundTripResponse(stored.versionId().toHex(), stored.ciphertextDigest().toHex(),
				stored.replacesVersionId().toHex(), plaintext.length, Arrays.equals(plaintext, loaded.plaintext()));
	}

	private static EvmAddress owner(String text) {
		try {
			return EvmAddress.of(text);
		}
		catch (IllegalArgumentException ex) {
			throw new ValidationFailedException("ownerAddress must be a non-zero 0x-prefixed 20-byte address");
		}
	}

	private static Bytes32 replaces(String text) {
		if (text == null || text.isBlank()) {
			return Bytes32.ZERO;
		}
		try {
			return Bytes32.fromHex(text);
		}
		catch (IllegalArgumentException ex) {
			throw new ValidationFailedException("replacesVersionId must be 0x followed by 64 hex digits");
		}
	}
}
