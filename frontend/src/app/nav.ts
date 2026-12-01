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

/** Roles that have a workspace with its own navigation. */
export type WorkspaceRole = "patient" | "clinician" | "researcher";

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

/** Clinician workspace navigation (docs/design/frontend-screen-flow.md, C1 to C3). */
export const CLINICIAN_NAV: NavGroup[] = [
  {
    label: "Workspace",
    items: [{ to: "access", label: "Patient access", icon: "key" }],
  },
  {
    label: "Clinical work",
    items: [
      { to: "queries", label: "Clinical queries", icon: "clipboard" },
      { to: "request", label: "Request access", icon: "requests" },
    ],
  },
];

/** Researcher workspace navigation (docs/design/frontend-screen-flow.md, R1 and R2). */
export const RESEARCHER_NAV: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { to: "requests", label: "Research requests", icon: "researcher" },
      { to: "new", label: "New request", icon: "requests" },
    ],
  },
];

export const WORKSPACE: Record<WorkspaceRole, { label: string; icon: IconName; nav: NavGroup[] }> = {
  patient: { label: "Patient workspace", icon: "user", nav: PATIENT_NAV },
  clinician: { label: "Clinician workspace", icon: "clinician", nav: CLINICIAN_NAV },
  researcher: { label: "Researcher workspace", icon: "researcher", nav: RESEARCHER_NAV },
};

/** First page of a workspace: where its logo link and its index route lead. */
export function firstPage(role: WorkspaceRole): string {
  return WORKSPACE[role].nav[0].items[0].to;
}

/** The navigation icon of the page at `path`, so a page header matches its menu entry. */
export function pageIcon(path: string, role: WorkspaceRole = "patient"): IconName {
  for (const g of WORKSPACE[role].nav) for (const i of g.items) if (path.endsWith(`/${i.to}`)) return i.icon;
  return WORKSPACE[role].nav[0].items[0].icon;
}

export function pageLabel(path: string, role: WorkspaceRole = "patient"): string {
  for (const g of WORKSPACE[role].nav) for (const i of g.items) if (path.endsWith(`/${i.to}`)) return i.label;
  return WORKSPACE[role].nav[0].items[0].label;
}
