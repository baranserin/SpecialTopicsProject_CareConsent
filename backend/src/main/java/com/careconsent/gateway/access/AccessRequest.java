package com.careconsent.gateway.access;

import java.time.Instant;
import java.util.List;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * A clinician's off-chain treatment access request. It holds opaque ids only; a request is not a grant
 * and never makes data available by itself.
 *
 * @param grantId the patient's on-chain grant once approved, otherwise {@code null}
 */
public record AccessRequest(Bytes32 requestId, EvmAddress clinician, EvmAddress patient, List<Bytes32> versionIds,
		int requestedDays, Instant requestedAt, State state, Bytes32 grantId, Instant decidedAt) {

	/** Gateway-side state; after {@code APPROVED} the visible status comes from the linked grant on chain. */
	public enum State {
		PENDING, REFUSED, APPROVED
	}

	public AccessRequest {
		versionIds = List.copyOf(versionIds);
	}
}
