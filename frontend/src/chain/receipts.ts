/**
 * Receipt verification (S8, IR-03). A gateway release is anchored on chain as a commitment to a
 * private off-chain receipt: receiptCommitment = sha256(exactEncryptedReleaseReceiptBytes)
 * (docs/contract-interface.md §3.1). The browser cannot decrypt those bytes (the key stays in the
 * gateway) and never tries. It hashes the encrypted bytes the gateway hands over and checks that they
 * are exactly the receipt anchored on chain. "Verified" is only ever returned when BOTH exist and agree:
 *   1. the chain holds a ReleaseRecorded commitment for the release, and
 *   2. the SHA-256 of the encrypted receipt bytes equals exactly that commitment.
 * Everything else is "unverified" (not enough evidence) or "failed" (evidence disagrees).
 * The decrypted details and the delivery status are not part of the hash and do not change the result.
 * A receipt describes an authorised release attempt; it never proves that a person read the data.
 */
import { decodeBase64, encodeBase64, sha256 } from "ethers";
import type { AccessReceipt, Bytes32 } from "../types/models";

/** Standard base64 (RFC 4648) with padding. Node's decoder accepts almost anything, so check first. */
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

/**
 * SHA-256 over the exact encrypted receipt bytes. Returns null (never throws) when the value is not
 * non-empty, padded, canonical standard base64; the caller treats that as an altered receipt.
 * Canonical: the text is the one encoding of its bytes (unused trailing bits are zero), so two
 * different texts can never stand for the same receipt.
 */
export function encryptedReceiptDigest(base64: string): Bytes32 | null {
  if (typeof base64 !== "string" || base64.length === 0 || !BASE64.test(base64)) return null;
  try {
    const bytes = decodeBase64(base64);
    if (encodeBase64(bytes) !== base64) return null;
    return sha256(bytes) as Bytes32;
  } catch {
    return null;
  }
}

export type UnverifiedReason = "no-chain-event" | "no-details";
export type FailedReason = "receipt-altered" | "chain-mismatch";

export type Verification =
  | { kind: "verified" }
  | { kind: "unverified"; reason: UnverifiedReason }
  | { kind: "failed"; reason: FailedReason };

/**
 * Pure verification rule. `onChainCommitment` is the commitment found in a ReleaseRecorded event
 * (null when none exists); `receipt` is the gateway's receipt when one is available.
 */
export function verifyRelease(onChainCommitment: Bytes32 | null, receipt: AccessReceipt | undefined): Verification {
  const bytes = receipt?.encryptedReceipt;
  const digest = bytes === undefined ? null : encryptedReceiptDigest(bytes);
  // The bytes no longer match the receipt's own commitment (or are not base64): changed after issue.
  if (receipt && bytes !== undefined && (digest === null || digest.toLowerCase() !== receipt.receiptCommitment.toLowerCase())) {
    return { kind: "failed", reason: "receipt-altered" };
  }
  if (onChainCommitment === null) return { kind: "unverified", reason: "no-chain-event" };
  if (!receipt || digest === null) return { kind: "unverified", reason: "no-details" };
  if (onChainCommitment.toLowerCase() !== digest.toLowerCase()) return { kind: "failed", reason: "chain-mismatch" };
  return { kind: "verified" };
}
