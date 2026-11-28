import type { FhirResourceType } from "../types/models";
import { Icon, type IconName } from "./icons";

const BY_TYPE: Record<FhirResourceType, IconName> = {
  Condition: "condition",
  MedicationStatement: "medication",
  AllergyIntolerance: "allergy",
  Observation: "pulse",
};

/** Icon per record type (decorative: the text label carries the meaning). */
export function RecordIcon({ type }: { type: FhirResourceType }) {
  return <Icon name={BY_TYPE[type]} size={20} />;
}