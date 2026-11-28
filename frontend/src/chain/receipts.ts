/**
 * Receipt reconciliation (S8): compare a private off-chain receipt with the commitment the
 * gateway anchored on chain. A receipt describes an authorised release attempt; it does not
 * prove that a person read the data or that nothing was shared onward.
 */
import { sha256, toUtf8Bytes, type EventLog } from "ethers";
import { getContract } from "./contracts";
import { getBrowserProvider } from "../wallet/wallet";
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

export type Reconciliation =
  | { kind: "matched" }
  /** The private receipt text no longer matches its own commitment: it was modified. */
  | { kind: "altered" }
  /** The chain holds a different commitment than the receipt. */
  | { kind: "chain-mismatch" }
  | { kind: "not-on-chain" }
  | { kind: "unavailable" };

/** Looks up the anchored commitment for a release id; null when no event exists. */
export async function findOnChainCommitment(releaseId: Bytes32): Promise<Bytes32 | null> {
  const consent = getContract("ConsentManager", getBrowserProvider());
  const events = await consent.queryFilter(consent.filters.ReleaseRecorded(releaseId));
  if (events.length === 0) return null;
  return (events[0] as EventLog).args[4] as Bytes32; // receiptCommitment
}

export async function reconcileReceipt(receipt: AccessReceipt): Promise<Reconciliation> {
  if (receipt.details && receiptDigest(receipt.details) !== receipt.receiptCommitment) {
    return { kind: "altered" };
  }
  try {
    const onChain = await findOnChainCommitment(receipt.releaseId);
    if (onChain === null) return { kind: "not-on-chain" };
    return onChain.toLowerCase() === receipt.receiptCommitment.toLowerCase()
      ? { kind: "matched" }
      : { kind: "chain-mismatch" };
  } catch {
    return { kind: "unavailable" };
  }
}
