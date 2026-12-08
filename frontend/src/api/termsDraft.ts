/**
 * The terms a researcher funded are kept until the gateway has them, so a failed send can be repeated
 * after a reload without funding again (K3).
 *
 * Privacy and isolation:
 * - Only the researcher's own study purpose, field names and opaque version ids are kept; no health data.
 * - sessionStorage, not localStorage: the draft lives in this tab only and is gone when the tab closes.
 * - The key carries the researcher's address, and a draft is returned only to that address.
 * - Every draft is removed when a signed-in session ends (sign-out, disconnect, account or network
 *   change, expired gateway session), and once the gateway has the terms.
 */
import type { Bytes32 } from "../types/models";

export interface TermsDraft { requestId: Bytes32; studyPurpose: string; fields: string[]; versionIds: Bytes32[] }

const PREFIX = "careconsent.terms.";
const draftKey = (researcher: string, requestId: string) => `${PREFIX}${researcher.toLowerCase()}.${requestId.toLowerCase()}`;

function store(): Storage | null {
  try { return globalThis.sessionStorage ?? null; } catch { return null; }
}

export function saveTermsDraft(researcher: string, d: TermsDraft): void {
  try { store()?.setItem(draftKey(researcher, d.requestId), JSON.stringify(d)); } catch { /* storage blocked: the in-page retry still works */ }
}

export function loadTermsDraft(researcher: string, requestId: string): TermsDraft | null {
  try {
    const d = JSON.parse(store()?.getItem(draftKey(researcher, requestId)) ?? "null") as TermsDraft | null;
    return d && typeof d.requestId === "string" && d.requestId.toLowerCase() === requestId.toLowerCase() &&
      Array.isArray(d.versionIds) && Array.isArray(d.fields) && typeof d.studyPurpose === "string" ? d : null;
  } catch { return null; }
}

export function clearTermsDraft(researcher: string, requestId: string): void {
  try { store()?.removeItem(draftKey(researcher, requestId)); } catch { /* ignore */ }
}

/**
 * Removes every terms draft from session storage, and any left in localStorage by an earlier build
 * of this branch. Called when a signed-in session ends.
 */
export function clearAllTermsDrafts(): void {
  for (const s of [store(), (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })()]) {
    if (!s) continue;
    try {
      const keys: string[] = [];
      for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k?.startsWith(PREFIX)) keys.push(k); }
      keys.forEach((k) => s.removeItem(k));
    } catch { /* ignore */ }
  }
}
