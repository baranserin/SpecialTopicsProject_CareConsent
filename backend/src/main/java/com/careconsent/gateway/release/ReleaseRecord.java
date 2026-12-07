package com.careconsent.gateway.release;

import java.time.Instant;
import java.util.Locale;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * One row of {@code release_receipt}: the sealed receipt of a release attempt and what happened to it.
 * Holds no clinical value; the encrypted receipt is opened only by the gateway.
 *
 * @param requestId the funded research request, {@code null} for a clinical query
 * @param deliveryStatus {@code null} until anchored, then {@link Delivery}
 * @param settlementState research only, {@code null} for a clinical query
 */
public record ReleaseRecord(Bytes32 releaseId, Kind kind, EvmAddress patient, EvmAddress grantee, Bytes32 grantId,
		int purpose, Bytes32 requestId, byte[] encryptedReceipt, Bytes32 receiptCommitment, AnchorState anchorState,
		Long anchorBlock, Bytes32 anchorTx, Delivery deliveryStatus, Settlement settlementState, Bytes32 settlementTx,
		Instant createdAt) {

	public enum Kind {
		QUERY, RESEARCH
	}

	/** Where the receipt commitment stands on chain, as far as the gateway knows. */
	public enum AnchorState {
		/** Sealed and stored; {@code recordRelease} not answered yet. */
		PENDING,
		/** {@code recordRelease} was mined; only now may the response be attempted. */
		ANCHORED,
		/** The contract refused the anchor; nothing was sent. */
		REJECTED,
		/** No confirmation in time; nothing was sent. The chain may still hold it (reconciled when listed). */
		UNCONFIRMED
	}

	/** {@code ReleaseOutcome} of the frontend, plus {@code not-sent} for an attempt that stopped before sending. */
	public enum Delivery {
		RELEASED, DELIVERY_UNCONFIRMED, NOT_SENT;

		public String wireName() {
			return name().toLowerCase(Locale.ROOT).replace('_', '-');
		}
	}

	/** Research settlement after the response attempt (decision K4). */
	public enum Settlement {
		/** Not attempted yet (response still being sent). */
		PENDING,
		/** {@code settleResearch} was mined, or the chain already showed the release as settled. */
		SETTLED,
		/** Delivery was not confirmed, so no settlement was attempted (K4, TC-ERR-003). */
		WITHHELD,
		/** The contract refused the settlement. */
		FAILED,
		/** No confirmation in time; reconcile before trying again. */
		UNCERTAIN;

		public String wireName() {
			return name().toLowerCase(Locale.ROOT);
		}
	}

	public ReleaseRecord {
		encryptedReceipt = encryptedReceipt.clone();
	}

	@Override
	public byte[] encryptedReceipt() {
		return encryptedReceipt.clone();
	}

	@Override
	public String toString() {
		return "ReleaseRecord[" + releaseId + ", " + kind + ", " + anchorState + "]";
	}
}
