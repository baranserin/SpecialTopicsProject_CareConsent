/**
 * Receipt verification (S8). A gateway release is anchored on chain as a commitment to a private
 * off-chain receipt. "Verified" is only ever returned when BOTH exist and agree:
 *   1. the chain holds a ReleaseRecorded commitment for the release, and
 *   2. the receipt details hash (SHA-256) to exactly that commitment.
 * Everything else is "unverified" (not enough evidence) or "failed" (evidence disagrees).
 * A receipt describes an authorised release attempt; it never proves that a person read the data.
 */
import { sha256, toUtf8Bytes } from "ethers";
import type { AccessReceipt, Bytes32 } from "../types/models";

/** SHA-256 over the canonical receipt details (fixed key order). */
export function receiptDigest(details: NonNullable<AccessReceipt["details"]>): Bytes32 {
  const canonical = JSON.stringify({
    versionIds: details.versionIds,
    releasedAt: details.releasedAt,
    outcome: details.outcome,
  });
  return sha256(toUtf8Bytes(canonical)) as Bytes32;
}

export type UnverifiedReason = "no-chain-event" | "no-details";
export type FailedReason = "receipt-altered" | "chain-mismatch";

export type Verification =
  | { kind: "verified" }
  | { kind: "unverified"; reason: UnverifiedReason }
  | { kind: "failed"; reason: FailedReason };

/**
 * Pure verification rule. `onChainCommitment` is the commitment found in a ReleaseRecorded event
 * (null when none exists); `receipt` is the gateway's private receipt when one is available.
 */
export function verifyRelease(onChainCommitment: Bytes32 | null, receipt: AccessReceipt | undefined): Verification {
  const digest = receipt?.details ? receiptDigest(receipt.details) : null;
  // The receipt no longer matches its own commitment: it was modified after it was issued.
  if (receipt && digest && digest.toLowerCase() !== receipt.receiptCommitment.toLowerCase()) {
    return { kind: "failed", reason: "receipt-altered" };
  }
  if (onChainCommitment === null) return { kind: "unverified", reason: "no-chain-event" };
  if (!receipt || !digest) return { kind: "unverified", reason: "no-details" };
  if (onChainCommitment.toLowerCase() !== digest.toLowerCase()) return { kind: "failed", reason: "chain-mismatch" };
  return { kind: "verified" };
}
