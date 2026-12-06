package com.careconsent.gateway.access;

import java.util.List;

import com.careconsent.gateway.chain.ChainTime;
import com.careconsent.gateway.chain.ConsentGrant;
import com.careconsent.gateway.ids.Bytes32;

/**
 * The outcome of one {@link ConsentGuard} check. An {@code ALLOW} carries the confirmed grant, its
 * verified scope, the versions that may be released and the block the decision was taken at; a
 * {@code DENY} carries only the reason.
 *
 * <p>An {@code ALLOW} is an initial check. The release path must check again right before anything
 * leaves the gateway, and the contract checks a third time when the receipt is anchored.
 */
public record ConsentDecision(boolean allowed, DenyReason reason, ConsentGrant grant, Scope scope,
		List<Bytes32> versionIds, ChainTime decidedAt) {

	static ConsentDecision allow(ConsentGrant grant, Scope scope, List<Bytes32> versionIds, ChainTime decidedAt) {
		return new ConsentDecision(true, null, grant, scope, List.copyOf(versionIds), decidedAt);
	}

	static ConsentDecision deny(DenyReason reason, ChainTime decidedAt) {
		return new ConsentDecision(false, reason, null, null, List.of(), decidedAt);
	}

	@Override
	public String toString() {
		return allowed ? "ALLOW[" + versionIds.size() + " version(s) at block " + decidedAt.blockNumber() + "]"
				: "DENY[" + reason + "]";
	}
}
