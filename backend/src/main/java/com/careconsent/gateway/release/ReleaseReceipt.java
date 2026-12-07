package com.careconsent.gateway.release;

import java.nio.charset.StandardCharsets;
import java.util.List;

import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.keys.KeyService;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * The private receipt of one release attempt (FR-20, decision K1). It is written before the response is
 * attempted, so it records what the gateway was about to release, never whether it arrived.
 *
 * <p>The JSON is sealed under the KEK with the releaseId as AAD; those exact bytes are the
 * {@code encryptedReceipt} the patient receives, and {@code receiptCommitment = SHA-256(encryptedReceipt)} is
 * what {@code ConsentManager.recordRelease} anchors. A receipt attests an authorised gateway release attempt;
 * it does not prove that anyone viewed the data.
 *
 * @param format {@link #FORMAT}
 * @param kind {@code query} or {@code research}
 * @param purpose on-chain purpose code (1 treatment, 2 research)
 * @param templateId T1…T5 for a clinical query, otherwise {@code null}
 * @param requestId the funded research request, otherwise {@code null}
 * @param fields the approved research fields, otherwise empty
 * @param windowStart interval start for T1/T4/T5 (ISO-8601 UTC), otherwise {@code null}
 * @param versionIds every version the gateway decrypted for this release (the grant's scope)
 * @param resultVersionIds the versions the released rows derive from, in row order without repeats
 * @param releasedAt timestamp of the block of the final consent check (Unix seconds)
 * @param decidedAtBlock that block's number
 */
public record ReleaseReceipt(String format, String releaseId, String kind, String grantId, String gateway,
		String grantee, String patient, int purpose, String scopeCommitment, String templateId, String requestId,
		List<String> fields, String windowStart, String windowEnd, List<String> versionIds, List<String> resultVersionIds,
		int rowCount, long releasedAt, long decidedAtBlock) {

	public static final String FORMAT = "careconsent-receipt:1";

	/** AAD domain of the sealed receipt. */
	static final String FIELD = "release-receipt";

	private static final JsonMapper JSON = JsonMapper.builder().build();

	public ReleaseReceipt {
		fields = fields == null ? List.of() : List.copyOf(fields);
		versionIds = List.copyOf(versionIds);
		resultVersionIds = List.copyOf(resultVersionIds);
	}

	/** The sealed bytes and their commitment. */
	public record Sealed(byte[] encrypted, Bytes32 commitment) {
	}

	public Sealed seal(KeyService keys) {
		byte[] plain = JSON.writeValueAsString(this).getBytes(StandardCharsets.UTF_8);
		byte[] encrypted = keys.sealField(FIELD, Bytes32.fromHex(releaseId), plain);
		return new Sealed(encrypted, Digests.sha256(encrypted));
	}

	/**
	 * @throws IntegrityException if the bytes were altered, belong to another release or are not a receipt
	 */
	public static ReleaseReceipt open(KeyService keys, Bytes32 releaseId, byte[] encrypted) {
		byte[] plain = keys.openField(FIELD, releaseId, encrypted);
		try {
			ReleaseReceipt receipt = JSON.readValue(plain, ReleaseReceipt.class);
			if (!FORMAT.equals(receipt.format()) || !releaseId.toHex().equals(receipt.releaseId())) {
				throw new IntegrityException("stored receipt does not belong to this release");
			}
			return receipt;
		}
		catch (JacksonException ex) {
			throw new IntegrityException("stored receipt is not a receipt");
		}
	}
}
