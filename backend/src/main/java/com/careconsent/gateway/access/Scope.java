package com.careconsent.gateway.access;

import java.util.List;

import com.careconsent.gateway.ids.Bytes32;
import com.careconsent.gateway.ids.EvmAddress;

/**
 * An immutable grant scope: the patient and the exact version list behind one on-chain
 * {@code scopeCommitment}, sorted strictly ascending as the commitment requires.
 */
public record Scope(Bytes32 commitment, EvmAddress patient, List<Bytes32> versionIds) {

	public Scope {
		versionIds = List.copyOf(versionIds);
	}

	public boolean contains(Bytes32 versionId) {
		return versionIds.contains(versionId);
	}
}
