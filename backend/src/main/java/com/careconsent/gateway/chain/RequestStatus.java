package com.careconsent.gateway.chain;

/** {@code IResearchSettlement.RequestStatus} ({@code uint8}), in Solidity declaration order. */
public enum RequestStatus {

	NOT_FOUND,

	/** Fee escrowed and {@code now < expiresAt}. */
	FUNDED,

	/** The named patient refused; the fee went back to the researcher. */
	REFUSED,

	/** The gateway attested a release and the patient was paid once. */
	SETTLED,

	/** Expired unused and refunded to the researcher. */
	REFUNDED,

	/** Still funded but {@code now >= expiresAt}; eligible for a refund. */
	EXPIRED;

	public static RequestStatus fromCode(int code) {
		RequestStatus[] all = values();
		if (code < 0 || code >= all.length) {
			throw new IllegalArgumentException("unknown RequestStatus " + code);
		}
		return all[code];
	}
}
