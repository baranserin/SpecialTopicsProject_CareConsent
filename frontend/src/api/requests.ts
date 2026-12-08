/**
 * Access requests (docs/backend-api.md, "Access requests and consent"). A request is gateway data, not
 * a grant: it never gives access by itself. Treatment requests are made by a clinician and decided by
 * the patient; approving one means signing a Treatment grant on chain and then linking it to the
 * request. Research requests are funded on chain by the researcher and appear here once their terms are
 * fixed at the gateway (they carry purpose, fields, fee and expiry).
 *
 * The synthetic setup has no gateway: one labelled demo request is returned there instead.
 */
import { ANVIL_ACCOUNTS, MOCK_RECORDS } from "../mocks/mockData";
import { Purpose, type Address, type Bytes32, type UnixSeconds } from "../types/models";
import { ServiceUnavailableError, gatewayFetch } from "./gateway";
import { USE_MOCK } from "./records";

export type TreatmentRequestStatus = "pending" | "refused" | "active" | "expired" | "revoked";
export type ResearchRequestStatus = "funded" | "refused" | "settled" | "refunded" | "expired" | "not-found";

export interface AccessRequestItem {
  requestId: string;
  kind: "treatment" | "research";
  requester: Address;
  requesterLabel: string;
  patient: Address;
  purpose: Purpose;
  /** Versions the requester asked for. The patient may remove some, never add. */
  versionIds: Bytes32[];
  requestedAt: UnixSeconds;
  /** Treatment only. */
  requestedDays: number | null;
  status: TreatmentRequestStatus | ResearchRequestStatus;
  /** Treatment only: the grant the patient linked to this request. */
  grantId: Bytes32 | null;
  /** Research only: the commitment the request was funded with, and its fixed terms. */
  scopeCommitment: Bytes32 | null;
  studyPurpose: string | null;
  fields: string[] | null;
  expiresAt: UnixSeconds | null;
  /** Research only: the fee in test credits (no monetary value). */
  fee: bigint | null;
  /** True for the synthetic setup's labelled demo request. */
  demo?: boolean;
}

const BYTES32 = /^0x[0-9a-fA-F]{64}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const TREATMENT: readonly string[] = ["pending", "refused", "active", "expired", "revoked"];
const RESEARCH: readonly string[] = ["funded", "refused", "settled", "refunded", "expired", "not-found"];
const unreadable = () => new ServiceUnavailableError("The gateway sent requests this page cannot read, so none are shown. Try again.");

function parseItem(v: unknown): AccessRequestItem {
  const o = (v ?? {}) as Record<string, unknown>;
  const kind = o.kind;
  const status = o.status;
  const ids = o.versionIds;
  if (kind !== "treatment" && kind !== "research") throw unreadable();
  if (typeof o.requestId !== "string" || !BYTES32.test(o.requestId)) throw unreadable();
  if (typeof o.requester !== "string" || !ADDRESS.test(o.requester) || typeof o.patient !== "string" || !ADDRESS.test(o.patient)) throw unreadable();
  if (typeof status !== "string" || !(kind === "treatment" ? TREATMENT : RESEARCH).includes(status)) throw unreadable();
  if (!Array.isArray(ids) || ids.length === 0 || !ids.every((x) => typeof x === "string" && BYTES32.test(x))) throw unreadable();
  if (typeof o.requestedAt !== "number" || (o.purpose !== 1 && o.purpose !== 2) || (kind === "treatment") !== (o.purpose === 1)) throw unreadable();
  const grantId = o.grantId ?? null;
  if (grantId !== null && (typeof grantId !== "string" || !BYTES32.test(grantId))) throw unreadable();
  const fields = o.fields ?? null;
  if (fields !== null && (!Array.isArray(fields) || !fields.every((f) => typeof f === "string"))) throw unreadable();
  const scope = o.scopeCommitment ?? null;
  if (scope !== null && (typeof scope !== "string" || !BYTES32.test(scope))) throw unreadable();
  let fee: bigint | null = null;
  if (o.fee !== null && o.fee !== undefined) {
    if (typeof o.fee !== "string" || !/^\d{1,78}$/.test(o.fee)) throw unreadable();
    fee = BigInt(o.fee);
  }
  if (kind === "treatment" && (typeof o.requestedDays !== "number" || o.requestedDays < 1 || o.requestedDays > 365)) throw unreadable();
  return {
    requestId: o.requestId,
    kind,
    requester: o.requester as Address,
    requesterLabel: typeof o.requesterLabel === "string" ? o.requesterLabel : o.requester,
    patient: o.patient as Address,
    purpose: o.purpose as Purpose,
    versionIds: ids as Bytes32[],
    requestedAt: o.requestedAt,
    requestedDays: kind === "treatment" ? (o.requestedDays as number) : null,
    status: status as AccessRequestItem["status"],
    grantId: grantId as Bytes32 | null,
    scopeCommitment: scope as Bytes32 | null,
    studyPurpose: typeof o.studyPurpose === "string" ? o.studyPurpose : null,
    fields: fields as string[] | null,
    expiresAt: typeof o.expiresAt === "number" ? o.expiresAt : null,
    fee,
  };
}

/** Strict reading: one unreadable item refuses the whole answer (never a partial list). */
export function parseAccessRequests(body: unknown): AccessRequestItem[] {
  if (!Array.isArray(body)) throw unreadable();
  return body.map(parseItem);
}
export const parseAccessRequest = (body: unknown): AccessRequestItem => parseItem(body);

const MOCK_LATENCY_MS = 300;

/** The signed-in person's requests (patient: addressed to them; clinician/researcher: their own). */
export async function loadAccessRequests(): Promise<AccessRequestItem[]> {
  if (!USE_MOCK) return parseAccessRequests(await gatewayFetch<unknown>("/api/access-requests"));
  await new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
  const latest = (i: number) => MOCK_RECORDS[i].versions[MOCK_RECORDS[i].versions.length - 1].versionId;
  return [
    {
      requestId: "demo-req-1",
      kind: "treatment",
      requester: ANVIL_ACCOUNTS.clinician,
      requesterLabel: "Dr. Clinician",
      patient: ANVIL_ACCOUNTS.patient,
      purpose: Purpose.Treatment,
      versionIds: [latest(0), latest(1)],
      requestedAt: 1_795_000_000,
      requestedDays: 30,
      status: "pending",
      grantId: null,
      scopeCommitment: null,
      studyPurpose: null,
      fields: null,
      expiresAt: null,
      fee: null,
      demo: true,
    },
  ];
}

/** Clinician: asks `patient` for `versionIds` for treatment. No transaction; the patient decides. */
export async function createTreatmentRequest(patient: Address, versionIds: Bytes32[], requestedDays: number): Promise<AccessRequestItem> {
  return parseItem(await gatewayFetch<unknown>("/api/access-requests", { method: "POST", body: { patient, purpose: "treatment", versionIds, requestedDays } }));
}

/** Patient: refuses one of their pending treatment requests. */
export async function refuseRequest(requestId: string): Promise<AccessRequestItem> {
  return parseItem(await gatewayFetch<unknown>(`/api/access-requests/${requestId}/refuse`, { method: "POST" }));
}

/**
 * Patient: links a grant confirmed on chain to the request it answers. Safe to repeat: the gateway reads
 * the grant from the chain and accepts only a matching one, once.
 */
export async function linkGrantToRequest(requestId: string, grantId: Bytes32): Promise<AccessRequestItem> {
  return parseItem(await gatewayFetch<unknown>(`/api/access-requests/${requestId}/grant`, { method: "POST", body: { grantId } }));
}

/** What the clinician is about to ask for. */
export interface TreatmentDraft { patient: Address; versionIds: readonly string[]; requestedDays: number }

function sameRequest(r: AccessRequestItem, d: TreatmentDraft): boolean {
  if (r.kind !== "treatment" || r.patient.toLowerCase() !== d.patient.toLowerCase() || r.requestedDays !== d.requestedDays) return false;
  const want = new Set(d.versionIds.map((v) => v.toLowerCase()));
  return r.versionIds.length === want.size && r.versionIds.every((v) => want.has(v.toLowerCase()));
}

/**
 * A request of this clinician that is still waiting for the patient and asks for exactly the same
 * patient, versions and duration. Sending again is allowed, but only after the clinician confirms it.
 */
export function findOpenDuplicate(list: readonly AccessRequestItem[], d: TreatmentDraft): AccessRequestItem | null {
  return list.find((r) => r.status === "pending" && !r.grantId && sameRequest(r, d)) ?? null;
}

/**
 * After a send whose outcome is unknown (no answer, timeout, 5xx), the request the gateway may still
 * have recorded: one matching the draft that was not in `before`. Retrying then shows it instead of
 * creating a second one.
 */
export function recordedSince(before: ReadonlySet<string>, after: readonly AccessRequestItem[], d: TreatmentDraft): AccessRequestItem | null {
  return after.find((r) => !before.has(r.requestId.toLowerCase()) && sameRequest(r, d)) ?? null;
}

/** Newest first, the order every request list uses. */
export function newestFirst<T extends { requestedAt: number }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => b.requestedAt - a.requestedAt);
}
