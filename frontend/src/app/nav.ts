import type { IconName } from "../components/icons";

export interface NavItem {
  /** Path below the workspace base, e.g. "records". */
  to: string;
  label: string;
  icon: IconName;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Patient workspace navigation (the same routes serve the live workspace and the demo). */
export const PATIENT_NAV: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { to: "overview", label: "Overview", icon: "overview" },
      { to: "records", label: "My records", icon: "records" },
    ],
  },
  {
    label: "Sharing",
    items: [
      { to: "requests", label: "Requests", icon: "requests" },
      { to: "shared", label: "Shared with others", icon: "shared" },
    ],
  },
  { label: "Monitoring", items: [{ to: "activity", label: "Activity", icon: "activity" }] },
];

export function pageLabel(path: string): string {
  for (const g of PATIENT_NAV) for (const i of g.items) if (path.endsWith(`/${i.to}`)) return i.label;
  return "Overview";
}