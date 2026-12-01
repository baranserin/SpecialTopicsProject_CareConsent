/**
 * The five reviewed clinical query templates (semantic/queries/README.md, T1 to T5).
 * Clinicians choose a template and a permission; they never type SPARQL (FR-16).
 *
 * Running a template is the gateway's job: it checks the grant, decrypts only the permitted versions
 * and returns the projection with a release receipt. Until the gateway's query API exists, the
 * frontend shows the templates and disables running them. It never produces a result itself.
 */
import type { FhirResourceType, UnixSeconds } from "../types/models";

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

/** The gateway's query endpoint is not defined yet, so running a template is not possible. */
export const QUERY_SERVICE_CONNECTED = false;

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
