/**
 * Research terms, exports and settlement through the gateway (docs/backend-api.md, decisions K3 and K4).
 *
 * - Terms: after funding on chain, the researcher fixes the study purpose, the fields and the version
 *   list at the gateway (`POST /api/research-requests/{id}/terms`). The list must give the commitment the
 *   request was funded with. Terms never change; sending the same terms again is a no-op, so a failed
 *   send can be retried without funding again.
 * - Export: once the patient has signed a separate Research grant over the same commitment, the
 *   researcher asks for the export (`POST /api/research/exports`). Only the approved fields leave the
 *   gateway, without direct identifiers.
 * - Settlement: the gateway pays the patient's fee on chain after the export was delivered completely.
 *   When the outcome is unknown, `POST /api/research/exports/{releaseId}/settlement` reconciles with the
 *   chain first and never pays twice.
 */
import type { Bytes32 } from "../types/models";
import { AccessDeniedError, GatewayAuthError, IntegrityError, ServiceUnavailableError, ValidationError, gatewayFetch } from "./gateway";
import { parseAccessRequest, type AccessRequestItem } from "./requests";

/** The gateway's research allowlist: no direct identifiers (subject, identifier, names, notes) can be asked for. */
export const RESEARCH_FIELDS: { id: string; label: string }[] = [
  { id: "medicationCodeableConcept", label: "Medication (code)" },
  { id: "effectivePeriod", label: "Period of use" },
  { id: "status", label: "Status" },
  { id: "code", label: "Condition, allergy or observation (code)" },
  { id: "category", label: "Category" },
  { id: "clinicalStatus", label: "Clinical status" },
  { id: "verificationStatus", label: "Verification status" },
  { id: "onsetDateTime", label: "Onset date" },
  { id: "abatementDateTime", label: "Abatement date" },
  { id: "effectiveDateTime", label: "Observation date" },
  { id: "valueQuantity", label: "Observed value" },
  { id: "interpretation", label: "Interpretation" },
  { id: "criticality", label: "Allergy criticality" },
];
export const fieldLabel = (id: string) => RESEARCH_FIELDS.find((f) => f.id === id)?.label ?? id;

/**
 * Which research fields a FHIR R4 resource of each type can hold at its top level. The gateway exports
 * only the requested fields a record actually has and leaves the others out, so a field a record type
 * cannot have gives no value for that record.
 */
export const FIELDS_BY_TYPE: Record<string, readonly string[]> = {
  MedicationStatement: ["medicationCodeableConcept", "effectivePeriod", "status", "category"],
  Condition: ["code", "category", "clinicalStatus", "verificationStatus", "onsetDateTime", "abatementDateTime"],
  AllergyIntolerance: ["code", "category", "clinicalStatus", "verificationStatus", "onsetDateTime", "criticality"],
  Observation: ["code", "category", "status", "effectiveDateTime", "valueQuantity", "interpretation"],
};

/**
 * The requested versions for which none of the requested fields can exist (by record type). Unknown
 * types are never reported: only what is certain is said.
 */
export function versionsWithoutFields(versionIds: readonly string[], fields: readonly string[], typeOf: (versionId: string) => string | null): string[] {
  return versionIds.filter((v) => {
    const t = typeOf(v);
    const can = t ? FIELDS_BY_TYPE[t] : undefined;
    return !!can && !fields.some((f) => can.includes(f));
  });
}

/** The gateway requires 8–500 characters of plain text. */
export function checkStudyPurpose(text: string): string | null {
  const t = text.trim();
  if (t.length < 8) return "Describe the study purpose in at least 8 characters.";
  if (t.length > 500) return "Keep the study purpose under 500 characters.";
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(t)) return "Use plain text only.";
  return null;
}

export async function sendTerms(requestId: Bytes32, studyPurpose: string, fields: string[], versionIds: Bytes32[]): Promise<AccessRequestItem> {
  return parseAccessRequest(
    await gatewayFetch<unknown>(`/api/research-requests/${requestId}/terms`, { method: "POST", body: { studyPurpose: studyPurpose.trim(), fields, versionIds } }),
  );
}

export function termsErrorMessage(e: unknown): string {
  if (e instanceof GatewayAuthError) return "Your gateway session ended. Sign in again, then send the terms. The request stays funded.";
  if (e instanceof AccessDeniedError) return "The gateway refused these terms: this request already has other terms, or it is not yours. Nothing changed.";
  if (e instanceof ValidationError) return "The gateway did not accept these terms (purpose, fields, or a version list that does not match the funded request). The request stays funded; correct the terms and send them again.";
  return "The terms could not be sent. The request stays funded and nothing was charged again: send the terms again when the gateway is available.";
}

export type Settlement = "pending" | "settled" | "withheld" | "failed" | "uncertain";
const SETTLEMENTS: readonly string[] = ["pending", "settled", "withheld", "failed", "uncertain"];

export interface ExportResult {
  releaseId: Bytes32;
  requestId: Bytes32;
  grantId: Bytes32;
  studyPurpose: string;
  fields: string[];
  /** One object per released version: `version`, `resourceType` and the approved fields only. */
  records: Record<string, unknown>[];
  receipt: { receiptCommitment: Bytes32; anchorBlock: number; transactionHash: string };
  settlement: Settlement;
}

const B32 = /^0x[0-9a-fA-F]{64}$/;
const unreadable = () => new ServiceUnavailableError("The gateway sent an answer this page cannot read, so nothing is shown. Try again.");
/** Keys a research record may hold besides the approved fields. */
const RECORD_KEYS = new Set(["version", "resourceType"]);

export function parseExport(body: unknown, requestId: Bytes32, grantId: Bytes32): ExportResult {
  const b = (body ?? {}) as Record<string, unknown>;
  const rec = (b.receipt ?? {}) as Record<string, unknown>;
  const fields = b.fields;
  const records = b.records;
  if (b.code !== "OK" || typeof b.releaseId !== "string" || !B32.test(b.releaseId)) throw unreadable();
  if (String(b.requestId).toLowerCase() !== requestId.toLowerCase() || String(b.grantId).toLowerCase() !== grantId.toLowerCase()) throw unreadable();
  if (!Array.isArray(fields) || !fields.every((f) => typeof f === "string")) throw unreadable();
  // Defence in depth: a record holding anything but the approved fields is refused, never shown.
  if (!Array.isArray(records) || !records.every((r) => typeof r === "object" && r !== null && Object.keys(r).every((k) => RECORD_KEYS.has(k) || fields.includes(k)))) throw unreadable();
  if (typeof rec.receiptCommitment !== "string" || !B32.test(rec.receiptCommitment) || typeof rec.anchorBlock !== "number" || typeof rec.transactionHash !== "string") throw unreadable();
  if (typeof b.settlement !== "string" || !SETTLEMENTS.includes(b.settlement)) throw unreadable();
  return {
    releaseId: b.releaseId as Bytes32,
    requestId,
    grantId,
    studyPurpose: typeof b.studyPurpose === "string" ? b.studyPurpose : "",
    fields: fields as string[],
    records: records as Record<string, unknown>[],
    receipt: { receiptCommitment: rec.receiptCommitment as Bytes32, anchorBlock: rec.anchorBlock as number, transactionHash: rec.transactionHash as string },
    settlement: b.settlement as Settlement,
  };
}

export async function runExport(requestId: Bytes32, grantId: Bytes32): Promise<ExportResult> {
  return parseExport(await gatewayFetch<unknown>("/api/research/exports", { method: "POST", body: { requestId, grantId } }), requestId, grantId);
}

export type ExportFailure = "denied" | "unavailable" | "integrity" | "invalid" | "signed-out";
export function classifyExportFailure(e: unknown): ExportFailure {
  if (e instanceof GatewayAuthError) return "signed-out";
  if (e instanceof AccessDeniedError) return "denied";
  if (e instanceof IntegrityError) return "integrity";
  if (e instanceof ValidationError) return "invalid";
  return "unavailable";
}

export interface SettlementState {
  releaseId: Bytes32;
  requestId: Bytes32;
  deliveryStatus: string;
  settlement: Settlement;
  transactionHash: string | null;
}

/** Safe settlement retry: the gateway reads the chain first and pays at most once per release and request. */
export async function checkSettlement(releaseId: Bytes32): Promise<SettlementState> {
  const b = ((await gatewayFetch<unknown>(`/api/research/exports/${releaseId}/settlement`, { method: "POST" })) ?? {}) as Record<string, unknown>;
  if (typeof b.settlement !== "string" || !SETTLEMENTS.includes(b.settlement) || String(b.releaseId).toLowerCase() !== releaseId.toLowerCase()) throw unreadable();
  return {
    releaseId,
    requestId: b.requestId as Bytes32,
    deliveryStatus: String(b.deliveryStatus ?? ""),
    settlement: b.settlement as Settlement,
    transactionHash: typeof b.transactionHash === "string" ? b.transactionHash : null,
  };
}

// Terms drafts (K3 retry after a reload) live in termsDraft.ts: session storage, per researcher.
export { saveTermsDraft, loadTermsDraft, clearTermsDraft, clearAllTermsDrafts, type TermsDraft } from "./termsDraft";

/**
 * Where a funded research request stands for the researcher, from chain and gateway facts only:
 * terms at the gateway, the patient's separate Research grant, and an anchored export release.
 */
export type ResearchStage = "needs-terms" | "awaiting-approval" | "ready-to-export" | "exported" | "closed";
export function researchStage(input: { funded: boolean; hasTerms: boolean; activeResearchGrant: boolean; exportRelease: boolean }): ResearchStage {
  if (!input.funded) return "closed";
  if (input.exportRelease) return "exported";
  if (!input.hasTerms) return "needs-terms";
  return input.activeResearchGrant ? "ready-to-export" : "awaiting-approval";
}

/**
 * The payment state an export panel shows (CC-13). "Paid" comes only from the page's chain data, which the
 * request list, the counters and the history are read from too; a gateway answer "settled" stays "pending"
 * until that chain data holds the settlement. Without chain data (`paidOnChain` undefined) the gateway's
 * state is shown as is.
 */
export function displayedSettlement(gateway: Settlement, paidOnChain: boolean | undefined): Settlement {
  if (paidOnChain === undefined) return gateway;
  if (paidOnChain) return "settled";
  return gateway === "settled" ? "pending" : gateway;
}

/** A compact, readable rendering of one exported FHIR element (codes, periods, quantities). */
export function renderExportValue(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v !== "object") return String(v);
  if (Array.isArray(v)) return v.map(renderExportValue).filter(Boolean).join("; ");
  const o = v as Record<string, unknown>;
  if (Array.isArray(o.coding)) return (o.coding as Record<string, unknown>[]).map((c) => [c.code, c.display].filter(Boolean).join(" ")).join(", ");
  if ("start" in o || "end" in o) return `${o.start ?? "…"} – ${o.end ?? "…"}`;
  if ("value" in o) return `${o.value}${o.unit ? ` ${o.unit}` : ""}`;
  return JSON.stringify(o);
}
