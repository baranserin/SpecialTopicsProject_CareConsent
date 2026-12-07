package com.careconsent.gateway.release;

import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.careconsent.gateway.chain.AnchoredRelease;
import com.careconsent.gateway.chain.ChainUnavailableException;
import com.careconsent.gateway.chain.ReleaseAnchors;
import com.careconsent.gateway.crypto.Digests;
import com.careconsent.gateway.crypto.IntegrityException;
import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;
import com.careconsent.gateway.keys.KeyService;
import com.careconsent.gateway.release.ReleaseRecord.AnchorState;
import com.careconsent.gateway.release.ReleaseRecord.Delivery;

/**
 * The patient's release history (S8, UC-10; FR-21, decision K1). Each receipt carries the exact encrypted
 * bytes whose SHA-256 the gateway anchored, so the browser can hash them itself and compare with the
 * {@code ReleaseRecorded} event. {@code details} and {@code deliveryStatus} are shown for reading and are not
 * part of the hashed bytes: the delivery outcome is only known after anchoring.
 *
 * <p>{@code verification} is the gateway's own reconciliation of the stored bytes with the chain:
 * <ul>
 * <li>{@code verified}: the chain holds this release with exactly {@code SHA-256(encryptedReceipt)};</li>
 * <li>{@code mismatch}: the chain or the stored row holds another commitment, or the bytes do not open;</li>
 * <li>{@code no-chain-event}: the chain holds no release with this id;</li>
 * <li>{@code unavailable}: the chain could not be read, so nothing is claimed.</li>
 * </ul>
 * Only the patient's own receipts are listed; another wallet never sees them.
 */
@Service
public class ReceiptService {

	private static final Logger log = LoggerFactory.getLogger(ReceiptService.class);

	/** The receipt details shown for reading; not part of the committed bytes. */
	public record Details(List<String> versionIds, long releasedAt, String kind, String templateId, String requestId) {
	}

	/**
	 * One receipt in the shape agreed for {@code GET /api/receipts} (K1), plus the gateway's verification.
	 *
	 * @param recordedAt block timestamp of the {@code ReleaseRecorded} event, {@code null} when not readable
	 * @param encryptedReceipt base64 of the exact bytes whose SHA-256 is {@code receiptCommitment}
	 */
	public record ReceiptView(String releaseId, String grantId, String gateway, String grantee, int purpose,
			String receiptCommitment, Long recordedAt, String encryptedReceipt, Details details, String deliveryStatus,
			String settlement, String verification, String notice) {
	}

	private final ReleaseRepository releases;

	private final ReleaseAnchors anchors;

	private final KeyService keys;

	public ReceiptService(ReleaseRepository releases, ReleaseAnchors anchors, KeyService keys) {
		this.releases = releases;
		this.anchors = anchors;
		this.keys = keys;
	}

	public List<ReceiptView> list(EvmAddress patient) {
		List<ReceiptView> out = new ArrayList<>();
		boolean chainReadable = true;
		for (ReleaseRecord r : releases.findAnchorAttemptsByPatient(patient)) {
			byte[] encrypted = r.encryptedReceipt();
			Bytes32 digest = Digests.sha256(encrypted);
			ReleaseReceipt receipt = null;
			try {
				receipt = ReleaseReceipt.open(keys, r.releaseId(), encrypted);
			}
			catch (IntegrityException ex) {
				log.warn("Stored receipt of release {} does not open", r.releaseId());
			}
			boolean storedConsistent = receipt != null
					&& MessageDigest.isEqual(digest.toBytes(), r.receiptCommitment().toBytes());

			String verification;
			Long recordedAt = null;
			Bytes32 commitment = r.receiptCommitment();
			String gateway = receipt == null ? null : receipt.gateway();
			if (!chainReadable) {
				verification = "unavailable";
			}
			else {
				try {
					Optional<AnchoredRelease> onChain = anchors.release(r.releaseId());
					if (onChain.isEmpty()) {
						verification = "no-chain-event";
					}
					else {
						recordedAt = onChain.get().recordedAt();
						commitment = onChain.get().receiptCommitment();
						gateway = onChain.get().gateway().value();
						boolean matches = MessageDigest.isEqual(onChain.get().receiptCommitment().toBytes(), digest.toBytes());
						verification = matches && storedConsistent ? "verified" : "mismatch";
						if (matches && r.anchorState() == AnchorState.UNCONFIRMED) {
							releases.anchorFoundLater(r.releaseId());
						}
					}
				}
				catch (ChainUnavailableException ex) {
					chainReadable = false;
					verification = "unavailable";
				}
			}
			Details details = receipt == null ? null
					: new Details(receipt.versionIds(), receipt.releasedAt(), receipt.kind(), receipt.templateId(),
							receipt.requestId());
			Delivery delivery = r.deliveryStatus() == null ? Delivery.NOT_SENT : r.deliveryStatus();
			out.add(new ReceiptView(r.releaseId().toHex(), r.grantId().toHex(), gateway, r.grantee().value(), r.purpose(),
					commitment.toHex(), recordedAt, Base64.getEncoder().encodeToString(encrypted), details, delivery.wireName(),
					r.settlementState() == null ? null : r.settlementState().wireName(), verification,
					ReleasePipeline.RECEIPT_NOTICE));
		}
		return out;
	}
}
