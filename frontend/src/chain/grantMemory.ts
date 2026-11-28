/**
 * The chain stores only a commitment to a grant's version list, never the list itself. This keeps a
 * readable copy of what the patient shared in this browser, so "Shared with others" can show it.
 * It is a convenience, not a source of truth: it is shown only when its commitment matches the chain.
 */
import { computeScopeCommitment, type Address, type Bytes32 } from "../types/models";

const KEY = "careconsent-grant-memory-v1";

export interface GrantMemory {
  grantId: Bytes32;
  versionIds: Bytes32[];
  labels: string[];
  savedAt: number;
}

function readAll(): Record<string, GrantMemory> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, GrantMemory>;
  } catch {
    return {};
  }
}

export function rememberGrant(memory: GrantMemory): void {
  try {
    const all = readAll();
    all[memory.grantId.toLowerCase()] = memory;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // storage unavailable or full: the page then shows the commitment only
  }
}

/** Returns the remembered version list only if it reproduces the grant's on-chain scope commitment. */
export function recallGrant(grantId: Bytes32, owner: Address, scopeCommitment: Bytes32): GrantMemory | null {
  const m = readAll()[grantId.toLowerCase()];
  if (!m) return null;
  try {
    return computeScopeCommitment(owner, m.versionIds).toLowerCase() === scopeCommitment.toLowerCase() ? m : null;
  } catch {
    return null;
  }
}