/**
 * Release-receipt data access (S8, IR-03).
 *
 * - Live (`VITE_USE_MOCK=false`): GET /api/receipts with the patient session. The gateway returns only
 *   the signed-in patient's receipts, each with the exact encrypted receipt bytes (base64) whose SHA-256
 *   it anchored on chain. The browser hashes those bytes itself (src/chain/receipts.ts); it never
 *   decrypts them. The gateway's own `verification` field is ignored: the patient's browser checks independently.
 * - Synthetic: labelled demo receipts whose "encrypted" bytes are stand-in bytes, never a real receipt.
 */
import { encodeBase64, sha256, toUtf8Bytes } from "ethers";
import { ANVIL_ACCOUNTS, MOCK_RECORDS } from "../mocks/mockData";
import { isBytes32, Purpose, type AccessReceipt, type Address, type Bytes32, type ReleaseOutcome } from "../types/models";
import { NotOfferedError, ServiceUnavailableError, gatewayFetch } from "./gateway";
import { USE_MOCK } from "./records";

const MOCK_LATENCY_MS = 300;

// ---------------------------------------------------------------------------
// Live gateway
// ---------------------------------------------------------------------------

const OUTCOMES: ReleaseOutcome[] = ["released", "delivery-unconfirmed", "not-sent"];

function bad(): never {
  throw new ServiceUnavailableError("The gateway sent receipts this page cannot read. Nothing is shown.");
}
const b32 = (v: unknown): Bytes32 => (typeof v === "string" && isBytes32(v) ? (v.toLowerCase() as Bytes32) : bad());
const addr = (v: unknown): Address => (typeof v === "string" && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : bad());
const seconds = (v: unknown): number => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : bad());

function toReceipt(entry: unknown): AccessReceipt {
  if (typeof entry !== "object" || entry === null) bad();
  const r = entry as Record<string, unknown>;
  const purpose = r.purpose === Purpose.Treatment || r.purpose === Purpose.Research ? (r.purpose as Purpose) : bad();
  const deliveryStatus = OUTCOMES.includes(r.deliveryStatus as ReleaseOutcome) ? (r.deliveryStatus as ReleaseOutcome) : bad();

  // details are null when the gateway's stored receipt does not open; then nothing is shown about versions.
  let details: AccessReceipt["details"];
  if (r.details != null) {
    if (typeof r.details !== "object") bad();
    const d = r.details as Record<string, unknown>;
    if (!Array.isArray(d.versionIds)) bad();
    details = { versionIds: d.versionIds.map(b32), releasedAt: seconds(d.releasedAt) };
  }
  // Kept exactly as sent (any string): a malformed value must reach the verifier and fail there.
  const encryptedReceipt = r.encryptedReceipt == null ? undefined : typeof r.encryptedReceipt === "string" ? r.encryptedReceipt : bad();

  return {
    releaseId: b32(r.releaseId),
    grantId: b32(r.grantId),
    // null when the chain could not be read and the receipt does not open: kept null, never invented.
    gateway: r.gateway == null ? null : addr(r.gateway),
    grantee: addr(r.grantee),
    purpose,
    receiptCommitment: b32(r.receiptCommitment),
    // null when the chain event is not readable: shown as "not available"; a chain row uses its own time.
    recordedAt: r.recordedAt == null ? null : seconds(r.recordedAt),
    encryptedReceipt,
    details,
    deliveryStatus,
  };
}

/** Maps GET /api/receipts onto the frontend model, rejecting anything malformed. */
export function parseGatewayReceipts(body: unknown): AccessReceipt[] {
  if (!Array.isArray(body)) bad();
  return body.map(toReceipt);
}

async function loadGatewayReceipts(): Promise<AccessReceipt[]> {
  try {
    return parseGatewayReceipts(await gatewayFetch<unknown>("/api/receipts"));
  } catch (e) {
    if (e instanceof ServiceUnavailableError && e.status === 404) {
      throw new NotOfferedError("The gateway does not offer receipt details yet.");
    }
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Synthetic demo receipts
// ---------------------------------------------------------------------------

const id = (label: string) => sha256(toUtf8Bytes(`demo:${label}`)) as Bytes32;

/** Stand-in "encrypted" bytes: the UTF-8 of a fixed label. Not a real receipt and not decryptable. */
const demoBytes = (label: string) => toUtf8Bytes(`demo-encrypted-receipt:${label}`);

function receipt(
  label: string,
  grantLabel: string,
  releasedAt: number,
  deliveryStatus: ReleaseOutcome,
  versionIndexes: number[],
): AccessReceipt {
  const versionIds = versionIndexes.map((i) => MOCK_RECORDS[i].versions[MOCK_RECORDS[i].versions.length - 1].versionId);
  const bytes = demoBytes(label);
  return {
    releaseId: id(`release:${label}`),
    grantId: id(`grant:${grantLabel}`),
    gateway: ANVIL_ACCOUNTS.gateway,
    grantee: ANVIL_ACCOUNTS.clinician,
    purpose: Purpose.Treatment,
    receiptCommitment: sha256(bytes) as Bytes32,
    recordedAt: releasedAt,
    encryptedReceipt: encodeBase64(bytes),
    details: { versionIds, releasedAt },
    deliveryStatus,
  };
}

const DAY = 24 * 3600;
const DEMO_BASE = 1_795_000_000; // fixed demo timestamps (late Nov 2026)

/** The synthetic receipts. Exported for the logic tests. */
export function demoReceipts(): AccessReceipt[] {
  const list = [
    receipt("a", "g1", DEMO_BASE, "released", [0, 1]),
    receipt("b", "g1", DEMO_BASE + 2 * DAY, "released", [1]),
    // Delivery was not confirmed: the receipt itself is intact; only the delivery note differs.
    receipt("c", "g1", DEMO_BASE + 3 * DAY, "delivery-unconfirmed", [0]),
    receipt("d", "g1", DEMO_BASE + 4 * DAY, "released", [1, 2]),
    receipt("e", "g1", DEMO_BASE + 5 * DAY, "released", [2]),
  ];
  // Receipt "d" is altered after anchoring: same commitment, different encrypted bytes.
  list[3].encryptedReceipt = encodeBase64(demoBytes("d-altered"));
  return list.sort((x, y) => (y.recordedAt ?? 0) - (x.recordedAt ?? 0));
}

/**
 * Synthetic "chain" commitments for the demo, by release id. They are made up here and never read from
 * any chain: the demo uses them to show what Verified, altered and mismatching receipts look like, and
 * the page labels them as synthetic. Receipt "b" has none (no chain event); "e" has a different one
 * (chain mismatch); "d" keeps its original one, so its altered bytes fail.
 */
export function demoChainEvidence(): Map<string, Bytes32> {
  const byLabel = (label: string) => id(`release:${label}`).toLowerCase();
  return new Map<string, Bytes32>([
    [byLabel("a"), sha256(demoBytes("a")) as Bytes32],
    [byLabel("c"), sha256(demoBytes("c")) as Bytes32],
    [byLabel("d"), sha256(demoBytes("d")) as Bytes32],
    [byLabel("e"), sha256(demoBytes("e-other")) as Bytes32],
  ]);
}

/** Demo pages: always the synthetic receipts, never a gateway call. */
export async function loadDemoReceipts(): Promise<AccessReceipt[]> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
  return demoReceipts();
}

export async function loadReceipts(): Promise<AccessReceipt[]> {
  if (!USE_MOCK) return loadGatewayReceipts();
  return loadDemoReceipts();
}
