import type { FhirResourceType } from "../types/models";

/** Small line icons per record type (decorative; the text label carries the meaning). */
export function RecordIcon({ type }: { type: FhirResourceType }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  let body;
  switch (type) {
    case "Condition": // heart with pulse
      body = (
        <>
          <path d="M20.8 8.6c0 5-8.8 11-8.8 11S3.2 13.6 3.2 8.6A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.8 1.7z" />
          <path d="M6.5 12h3l1.5-3 2 6 1.5-3h3" />
        </>
      );
      break;
    case "MedicationStatement": // capsule
      body = (
        <>
          <rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-35 12 12)" />
          <path d="M9.4 6.9l5.2 10.2" />
        </>
      );
      break;
    case "AllergyIntolerance": // warning triangle
      body = (
        <>
          <path d="M12 3.5l9 16H3z" />
          <path d="M12 10v4.2M12 17h.01" />
        </>
      );
      break;
    case "Observation": // activity line
      body = <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />;
      break;
  }
  return <svg {...common}>{body}</svg>;
}
