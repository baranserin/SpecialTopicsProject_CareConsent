/**
 * Record data access.
 *
 * - `VITE_USE_MOCK=true` (default): synthetic records from src/mocks, labelled "Demo data" in the UI.
 * - `VITE_USE_MOCK=false`: the gateway (docs/backend-api.md §Records). Only the signed-in patient's
 *   own records; no CID, key or nonce ever reaches the browser.
 */
import { MOCK_RECORDS } from "../mocks/mockData";
import {
  ZERO_BYTES32,
  isBytes32,
  type Address,
  type Bytes32,
  type FhirResourceType,
  type HealthRecord,
  type HealthRecordVersion,
  type RegistrationState,
} from "../types/models";
import { ServiceUnavailableError, gatewayFetch } from "./gateway";

export { ServiceUnavailableError } from "./gateway";

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

/**
 * Why a gateway feature is missing, for sentences like "kept by the gateway, which …". In the
 * synthetic setup there is no gateway at all; with the gateway connected the feature is simply not
 * offered by it yet, and saying "not connected" there would be wrong.
 */
export const GATEWAY_GAP = USE_MOCK ? "which is not connected yet" : "which does not offer this yet";

/** Demo scenarios, so the empty and unavailable states (S12) can be checked by hand. */
export type MockScenario = "normal" | "empty" | "unavailable";

const MOCK_LATENCY_MS = 400;

const RESOURCE_TYPES: FhirResourceType[] = ["Condition", "MedicationStatement", "AllergyIntolerance", "Observation"];
const REGISTRATION: RegistrationState[] = ["registered", "pending", "mismatch", "integrity-failure"];

function bad(): never {
  throw new ServiceUnavailableError("The gateway sent an answer this page cannot read. Nothing is shown.");
}
const b32 = (v: unknown): Bytes32 => (typeof v === "string" && isBytes32(v) ? (v.toLowerCase() as Bytes32) : bad());
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : bad());
const type = (v: unknown): FhirResourceType => (RESOURCE_TYPES.includes(v as FhirResourceType) ? (v as FhirResourceType) : bad());

function toVersion(v: Record<string, unknown>): HealthRecordVersion {
  const registration = REGISTRATION.includes(v.registration as RegistrationState) ? (v.registration as RegistrationState) : bad();
  const verified = registration === "registered";
  return {
    versionId: b32(v.versionId),
    owner: str(v.owner) as Address,
    ciphertextDigest: b32(v.ciphertextDigest),
    replacesVersionId: v.replacesVersionId == null ? ZERO_BYTES32 : b32(v.replacesVersionId),
    registeredAt: typeof v.registeredAt === "number" ? v.registeredAt : 0,
    retired: v.retired === true,
    resourceType: type(v.resourceType),
    // Clinical fields come only from a fully verified version; the gateway sends null otherwise.
    recordedAt: verified ? str(v.recordedAt) : "",
    status: verified ? str(v.status) : "",
    summary: verified ? str(v.summary) : "",
    source: str(v.source),
    registration,
  };
}

/** Maps GET /api/records onto the frontend model, rejecting anything malformed. */
export function parseGatewayRecords(body: unknown): HealthRecord[] {
  if (!Array.isArray(body)) bad();
  return body.map((r) => {
    if (typeof r !== "object" || r === null) bad();
    const rec = r as Record<string, unknown>;
    if (!Array.isArray(rec.versions) || rec.versions.length === 0) bad();
    return {
      recordKey: str(rec.recordKey) || bad(),
      resourceType: type(rec.resourceType),
      title: str(rec.title),
      versions: rec.versions.map((v) => (typeof v === "object" && v !== null ? toVersion(v as Record<string, unknown>) : bad())),
    };
  });
}

export async function loadPatientRecords(scenario: MockScenario = "normal"): Promise<HealthRecord[]> {
  if (!USE_MOCK) return parseGatewayRecords(await gatewayFetch<unknown>("/api/records"));
  await new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
  if (scenario === "unavailable") throw new ServiceUnavailableError();
  if (scenario === "empty") return [];
  return MOCK_RECORDS;
}

// ---------------------------------------------------------------------------
// Import and correction (live gateway only)
// ---------------------------------------------------------------------------

/** One stored version, with the arguments the patient's wallet passes to RecordRegistry.registerVersion. */
export interface ImportedVersion {
  versionId: Bytes32;
  ciphertextDigest: Bytes32;
  replacesVersionId: Bytes32;
  resourceType: FhirResourceType;
  /** e.g. "MedicationStatement/ms02": the fixture resource it came from. */
  sourceResource: string;
}

function toImported(e: unknown): ImportedVersion {
  if (typeof e !== "object" || e === null) bad();
  const v = e as Record<string, unknown>;
  return {
    versionId: b32(v.versionId),
    ciphertextDigest: b32(v.ciphertextDigest),
    replacesVersionId: v.replacesVersionId == null ? ZERO_BYTES32 : b32(v.replacesVersionId),
    resourceType: type(v.resourceType),
    sourceResource: str(v.sourceResource),
  };
}

export function parseImported(body: unknown): ImportedVersion[] {
  if (!Array.isArray(body)) bad();
  return body.map(toImported);
}

/** Light shape check before sending; the gateway does the real validation (R01–R13, SHACL). */
export function readBundle(text: string): { bundle: unknown } | { error: string } {
  let bundle: unknown;
  try {
    bundle = JSON.parse(text);
  } catch {
    return { error: "This file is not valid JSON." };
  }
  const b = bundle as { resourceType?: unknown; entry?: unknown } | null;
  if (typeof bundle !== "object" || bundle === null || Array.isArray(bundle) || b?.resourceType !== "Bundle") {
    return { error: 'This is not a FHIR Bundle (resourceType must be "Bundle").' };
  }
  if (!Array.isArray(b.entry) || b.entry.length === 0) return { error: "The Bundle has no entries." };
  return { bundle };
}

export async function importBundle(bundle: unknown): Promise<ImportedVersion[]> {
  if (USE_MOCK) throw new ServiceUnavailableError("Importing needs the gateway; the synthetic setup cannot store records.");
  return parseImported(await gatewayFetch<unknown>("/api/records/import", { method: "POST", body: bundle }));
}

export async function importCorrection(versionId: Bytes32, bundle: unknown): Promise<ImportedVersion> {
  if (USE_MOCK) throw new ServiceUnavailableError("Corrections need the gateway; the synthetic setup cannot store records.");
  return toImported(await gatewayFetch<unknown>(`/api/records/versions/${versionId}/corrections`, { method: "POST", body: bundle }));
}

export interface RegistrationCheck {
  versionId: Bytes32;
  registered: boolean;
  ownerMatches: boolean;
  digestMatches: boolean;
  retired: boolean;
  registeredAt: number;
}

/** The gateway's comparison of the chain with its manifest, for one of the patient's versions. */
export async function checkRegistration(versionId: Bytes32): Promise<RegistrationCheck> {
  const v = await gatewayFetch<Record<string, unknown> | null>(`/api/records/versions/${versionId}/registration`);
  if (!v || typeof v !== "object") bad();
  return {
    versionId: b32(v.versionId),
    registered: v.registered === true,
    ownerMatches: v.ownerMatches === true,
    digestMatches: v.digestMatches === true,
    retired: v.retired === true,
    registeredAt: typeof v.registeredAt === "number" ? v.registeredAt : 0,
  };
}
