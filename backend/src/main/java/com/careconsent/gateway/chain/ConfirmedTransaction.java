package com.careconsent.gateway.chain;

import com.careconsent.gateway.ids.Bytes32;

/**
 * A gateway transaction that was mined with status 1.
 *
 * @param transactionHash hash of the signed transaction
 * @param blockNumber block it was mined in
 */
public record ConfirmedTransaction(Bytes32 transactionHash, long blockNumber) {
}
