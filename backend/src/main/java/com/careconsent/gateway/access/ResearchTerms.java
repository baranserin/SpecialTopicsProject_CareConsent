package com.careconsent.gateway.access;

import java.time.Instant;
import java.util.List;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * The terms of a research request funded on chain (K3): what the study is for and which fields it may
 * receive, bound to the {@code requestId} and to the funded {@code scopeCommitment}. Immutable once stored.
 */
public record ResearchTerms(Bytes32 requestId, EvmAddress researcher, EvmAddress patient, Bytes32 scopeCommitment,
		String studyPurpose, List<String> fields, Instant createdAt) {

	public ResearchTerms {
		fields = List.copyOf(fields);
	}

	/** Same terms regardless of when they were written. */
	boolean sameTermsAs(ResearchTerms other) {
		return requestId.equals(other.requestId) && researcher.equals(other.researcher) && patient.equals(other.patient)
				&& scopeCommitment.equals(other.scopeCommitment) && studyPurpose.equals(other.studyPurpose)
				&& fields.equals(other.fields);
	}
}
