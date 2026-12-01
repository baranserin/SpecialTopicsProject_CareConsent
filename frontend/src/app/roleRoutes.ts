/**
 * Role-based routing rules, kept free of React so they can be unit tested.
 * Roles come from the wallet's development convention (display only); the pages themselves still
 * read only what the chain allows the signed-in address to see.
 */
import type { Role } from "../wallet/wallet";

/** URL prefix of each role's workspace. Roles without one have none. */
const WORKSPACE_PREFIX: Partial<Record<Role, string>> = {
  patient: "/patient",
  clinician: "/clinician",
  researcher: "/researcher",
};

/** Where a signed-in role belongs. */
export function roleHome(role: Role): string {
  switch (role) {
    case "patient":
      return "/patient/overview";
    case "clinician":
      return "/clinician/access";
    case "researcher":
      return "/researcher/requests";
    default:
      return "/unsupported";
  }
}

/**
 * Where to go after sign-in. A page the person asked for before signing in is honoured only when it
 * lies inside their own workspace; anything else (another role's page, the demo, an unknown path)
 * falls back to the role's home, so a link can never open another role's workspace.
 */
export function landingAfterSignIn(role: Role, from: unknown): string {
  const prefix = WORKSPACE_PREFIX[role];
  if (prefix && typeof from === "string" && /^\/[a-z0-9/-]*$/.test(from) && from.startsWith(`${prefix}/`)) {
    return from;
  }
  return roleHome(role);
}
