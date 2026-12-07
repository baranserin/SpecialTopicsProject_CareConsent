package com.careconsent.gateway.chain;

/**
 * Hands out a fresh {@link ConsentReads} pinned to the latest confirmed block. Take a new one for every
 * decision so a check never mixes two chain states.
 */
public interface ConsentChain {

	/** @throws ChainUnavailableException if the chain cannot be read */
	ConsentReads reads();
}
