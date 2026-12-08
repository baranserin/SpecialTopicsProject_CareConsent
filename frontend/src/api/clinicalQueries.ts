/**
 * The five reviewed clinical query templates (semantic/queries/README.md, T1 to T5).
 * Clinicians choose a template and a permission; they never type SPARQL (FR-16).
 *
 * Running a template is the gateway's job (`POST /api/queries/{T1…T5}`, docs/backend-api.md): it checks
 * the grant at the latest block, decrypts only the permitted versions, runs the reviewed template, anchors
 * a release receipt on chain and only then answers. The frontend sends the grant and the patient and
 * nothing else (no window, no query text) and never produces a result itself.
 */
import { GrantStatus, type Address, type Bytes32, type FhirResourceType, type UnixSeconds } from "../types/models";
import { AccessDeniedError, GatewayAuthError, IntegrityError, ServiceUnavailableError, ValidationError, gatewayFetch } from "./gateway";
import { USE_MOCK } from "./records";

export type TemplateId = "T1" | "T2" | "T3" | "T4" | "T5";

export interface ClinicalTemplate {
  id: TemplateId;
  title: string;
  question: string;
  recordType: FhirResourceType;
  /** True when the template takes the evaluation interval [start, end). */
  usesInterval: boolean;
  /** A rule the clinician should know before reading the answer. */
  note?: string;
}

export const CLINICAL_TEMPLATES: ClinicalTemplate[] = [
  {
    id: "T1",
    title: "Antibiotic use, previous 12 months",
    question: "Which antibiotics did the patient record using during the interval?",
    recordType: "MedicationStatement",
    usesInterval: true,
    note: "Counts recorded use only. A prescription alone is not shown as confirmed use, and entered-in-error records are left out.",
  },
  {
    id: "T2",
    title: "Active conditions",
    question: "Which conditions are currently recorded as active?",
    recordType: "Condition",
    usesInterval: false,
  },
  {
    id: "T3",
    title: "Active allergies",
    question: "Which allergies are currently recorded as active?",
    recordType: "AllergyIntolerance",
    usesInterval: false,
  },
  {
    id: "T4",
    title: "Symptom observations",
    question: "Which symptoms were observed during the interval, and when?",
    recordType: "Observation",
    usesInterval: true,
  },
  {
    id: "T5",
    title: "Exercise observations",
    question: "Which exercise observations were recorded during the interval, and when?",
    recordType: "Observation",
    usesInterval: true,
  },
];

/** Queries run only against a real gateway; the synthetic setup has none, so Run stays disabled there. */
export const QUERY_SERVICE_CONNECTED = !USE_MOCK;

/** Readable names for the templates' SELECT columns (semantic/queries/t1…t5). */
export const COLUMN_LABEL: Record<string, string> = {
  version: "Source version",
  code: "Code",
  label: "Name",
  status: "Status",
  periodStart: "Use from",
  periodEnd: "Use until",
  onsetAt: "Onset",
  effectiveAt: "Observed",
  valueQuantity: "Value",
  unit: "Unit",
  recordedAt: "Recorded",
};

export interface QueryResult {
  code: "OK" | "NO_MATCH";
  releaseId: Bytes32;
  templateId: TemplateId;
  grantId: Bytes32;
  /** The gateway's window, computed from chain time; null for the status templates (T2, T3). */
  window: { start: string; end: string } | null;
  columns: string[];
  /** Only the template's columns; a value that is not recorded is absent. */
  rows: Record<string, string>[];
  /** PROV-O: every decrypted version (`used`) and the source of each row (`wasDerivedFrom[i]`). */
  provenance: { used: Bytes32[]; wasDerivedFrom: Bytes32[] };
  receipt: { receiptCommitment: Bytes32; anchorBlock: number; transactionHash: string };
}

const BYTES32 = /^0x[0-9a-fA-F]{64}$/;
const isB32 = (v: unknown): v is Bytes32 => typeof v === "string" && BYTES32.test(v);
const unreadable = () => new ServiceUnavailableError("The gateway sent an answer this page cannot read, so nothing is shown. Try again.");

/** Strict reading of a query answer: anything unexpected is refused as a whole, never shown in part. */
export function parseQueryResult(body: unknown, templateId: TemplateId, grantId: Bytes32): QueryResult {
  const b = (body ?? {}) as Record<string, unknown>;
  const rec = (b.receipt ?? {}) as Record<string, unknown>;
  const prov = (b.provenance ?? {}) as Record<string, unknown>;
  const win = b.window as Record<string, unknown> | null | undefined;
  const columns = b.columns;
  const rows = b.rows;
  if (b.code !== "OK" && b.code !== "NO_MATCH") throw unreadable();
  if (!isB32(b.releaseId) || b.templateId !== templateId || typeof b.grantId !== "string" || b.grantId.toLowerCase() !== grantId.toLowerCase()) throw unreadable();
  if (!Array.isArray(columns) || !columns.every((c) => typeof c === "string")) throw unreadable();
  if (!Array.isArray(rows) || !rows.every((r) => typeof r === "object" && r !== null && Object.entries(r).every(([k, v]) => columns.includes(k) && typeof v === "string"))) throw unreadable();
  if ((b.code === "NO_MATCH") !== (rows.length === 0)) throw unreadable();
  if (!isB32(rec.receiptCommitment) || typeof rec.anchorBlock !== "number" || typeof rec.transactionHash !== "string") throw unreadable();
  const used = Array.isArray(prov.used) ? prov.used : [];
  const derived = Array.isArray(prov.wasDerivedFrom) ? prov.wasDerivedFrom : [];
  if (!used.every(isB32) || !derived.every(isB32)) throw unreadable();
  if (win !== null && win !== undefined && (typeof win.start !== "string" || typeof win.end !== "string")) throw unreadable();
  return {
    code: b.code,
    releaseId: b.releaseId,
    templateId,
    grantId,
    window: win ? { start: win.start as string, end: win.end as string } : null,
    columns: columns as string[],
    rows: rows as Record<string, string>[],
    provenance: { used: used as Bytes32[], wasDerivedFrom: derived as Bytes32[] },
    receipt: { receiptCommitment: rec.receiptCommitment as Bytes32, anchorBlock: rec.anchorBlock as number, transactionHash: rec.transactionHash as string },
  };
}

/** Runs one reviewed template under one treatment grant. Throws a typed gateway error otherwise. */
export async function runTemplate(templateId: TemplateId, grantId: Bytes32, patient: Address): Promise<QueryResult> {
  const body = await gatewayFetch<unknown>(`/api/queries/${templateId}`, { method: "POST", body: { grantId, patient } });
  return parseQueryResult(body, templateId, grantId);
}

/**
 * Evaluation interval for interval templates: the half-open window [start, end) ending at the start
 * of the current UTC day by chain time and starting one calendar year earlier
 * (e.g. chain time 2026-12-01T09:30Z gives [2025-12-01T00:00Z, 2026-12-01T00:00Z)).
 */
export function evaluationWindow(chainTime: UnixSeconds): { start: UnixSeconds; end: UnixSeconds } {
  const d = new Date(chainTime * 1000);
  const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const start = Date.UTC(d.getUTCFullYear() - 1, d.getUTCMonth(), d.getUTCDate());
  return { start: start / 1000, end: end / 1000 };
}

/**
 * Why a run gave no result. Each kind has its own wording on the page (TC-QRY-002, TC-UI-002 U02–U05,
 * S12): a denial is not an outage, an outage is not an empty answer, and none of them shows clinical data.
 */
export type QueryFailure =
  | { kind: "revoked"; at: UnixSeconds }
  | { kind: "expired"; at: UnixSeconds }
  | { kind: "denied" }
  | { kind: "unavailable" }
  | { kind: "integrity" }
  | { kind: "invalid" }
  | { kind: "signed-out" };

/**
 * Classifies a failed run. On a denial the grant is read again from the chain (by the caller) so the
 * page can say the permission was revoked or has expired; the gateway itself answers 403 either way.
 */
export function classifyQueryFailure(
  e: unknown,
  grantNow: { status: GrantStatus; revokedAt: UnixSeconds; expiresAt: UnixSeconds } | null,
): QueryFailure {
  if (e instanceof GatewayAuthError) return { kind: "signed-out" };
  if (e instanceof IntegrityError) return { kind: "integrity" };
  if (e instanceof ValidationError) return { kind: "invalid" };
  if (e instanceof AccessDeniedError) {
    if (grantNow?.status === GrantStatus.Revoked) return { kind: "revoked", at: grantNow.revokedAt };
    if (grantNow?.status === GrantStatus.Expired) return { kind: "expired", at: grantNow.expiresAt };
    return { kind: "denied" };
  }
  return { kind: "unavailable" };
}
