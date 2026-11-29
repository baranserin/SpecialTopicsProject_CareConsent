/**
 * Release-receipt data access. Only synthetic receipts exist until the gateway defines its
 * receipt endpoint; they are labelled as demo data in the UI.
 */
import { sha256, toUtf8Bytes } from "ethers";
import { ANVIL_ACCOUNTS, MOCK_RECORDS } from "../mocks/mockData";
import { receiptDigest } from "../chain/receipts";
import { Purpose, type AccessReceipt, type Bytes32 } from "../types/models";
import { ServiceUnavailableError, USE_MOCK } from "./records";

const MOCK_LATENCY_MS = 300;

const id = (label: string) => sha256(toUtf8Bytes(`demo:${label}`)) as Bytes32;

function receipt(
  label: string,
  grantLabel: string,
  releasedAt: number,
  outcome: "released" | "delivery-unconfirmed",
  versionIndexes: number[],
): AccessReceipt {
  const versionIds = versionIndexes.map((i) => MOCK_RECORDS[i].versions[MOCK_RECORDS[i].versions.length - 1].versionId);
  const details = { versionIds, releasedAt, outcome };
  return {
    releaseId: id(`release:${label}`),
    grantId: id(`grant:${grantLabel}`),
    gateway: ANVIL_ACCOUNTS.gateway,
    grantee: ANVIL_ACCOUNTS.clinician,
    purpose: Purpose.Treatment,
    receiptCommitment: receiptDigest(details),
    recordedAt: releasedAt,
    details,
  };
}

function demoReceipts(): AccessReceipt[] {
  const day = 24 * 3600;
  const base = 1_795_000_000; // fixed demo timestamps (late Nov 2026)
  const list = [
    receipt("a", "g1", base, "released", [0, 1]),
    receipt("b", "g1", base + 2 * day, "released", [1]),
    receipt("c", "g1", base + 3 * day, "delivery-unconfirmed", [0]),
    receipt("d", "g1", base + 4 * day, "released", [1, 2]),
  ];
  // Receipt "d" is altered after anchoring: same commitment, different recorded content.
  const altered = list[3];
  if (altered.details) altered.details = { ...altered.details, versionIds: altered.details.versionIds.slice(0, 1) };
  return list.sort((x, y) => y.recordedAt - x.recordedAt);
}

export async function loadReceipts(): Promise<AccessReceipt[]> {
  if (!USE_MOCK) {
    throw new ServiceUnavailableError("The gateway receipt service is not connected yet (VITE_USE_MOCK=false).");
  }
  await new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
  return demoReceipts();
}
