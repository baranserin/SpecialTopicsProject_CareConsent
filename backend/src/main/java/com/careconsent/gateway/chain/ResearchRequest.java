package com.careconsent.gateway.chain;

import java.math.BigInteger;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * {@code IResearchSettlement.ResearchRequest}: a funded research request with its effective status as
 * evaluated by the contract at the block it was read from.
 *
 * @param fee valueless development test credits held in escrow
 * @param settledReleaseId the release that settled it, or {@link Bytes32#ZERO}
 */
public record ResearchRequest(Bytes32 requestId, EvmAddress researcher, EvmAddress patient, Bytes32 scopeCommitment,
		BigInteger fee, long fundedAt, long expiresAt, RequestStatus status, Bytes32 settledReleaseId, long settledAt) {
}
