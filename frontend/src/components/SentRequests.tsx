import { USE_MOCK } from "../api/records";
import { newestFirst, type AccessRequestItem } from "../api/requests";
import type { GrantRow } from "../chain/grants";
import { matchScopeSubset } from "../chain/scopeMatch";
import { formatEpoch, shortHex } from "./format";
import { recipientName } from "./Recipient";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";

export type SentRequestsState = { kind: "loading" } | { kind: "ready"; list: AccessRequestItem[] } | { kind: "unavailable"; detail: string };

const BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "badge-warn" },
  "pending-grant": { label: "Confirming", cls: "badge-warn" },
  refused: { label: "Refused", cls: "badge-neutral" },
  active: { label: "Active", cls: "badge-active" },
  expired: { label: "Expired", cls: "badge-expired" },
  revoked: { label: "Revoked", cls: "badge-revoked" },
};

export const statusKey = (r: AccessRequestItem) => (r.status === "pending" && r.grantId ? "pending-grant" : r.status);
export const isWaiting = (r: AccessRequestItem) => r.status === "pending" && !r.grantId;

/** One plain sentence per state, so the badge never has to be decoded. */
function explain(r: AccessRequestItem, grant: GrantRow | undefined): string {
  switch (statusKey(r)) {
    case "pending":
      return "Waiting for the patient to approve or refuse.";
    case "pending-grant":
      return "The patient approved; the permission is being confirmed on the chain.";
    case "refused":
      return "The patient refused. Nothing is shared.";
    case "active":
      return grant ? `Shared until ${formatEpoch(grant.grant.expiresAt)}.` : "Shared. Open Clinical queries to use it.";
    case "expired":
      return grant ? `Ended on ${formatEpoch(grant.grant.expiresAt)}. No new releases.` : "The end date passed. No new releases.";
    case "revoked":
      return grant ? `The patient ended it on ${formatEpoch(grant.grant.revokedAt)}. No new releases.` : "The patient ended it early. No new releases.";
    default:
      return "";
  }
}

/**
 * How many of the requested versions the linked permission covers: the subset of the requested ids
 * that reproduces the permission's commitment on the chain (see chain/scopeMatch.ts). Null when the
 * request has no permission yet or the list cannot be worked out.
 */
export function approvedCount(r: AccessRequestItem, grant: GrantRow | undefined): number | null {
  if (!r.grantId || !grant) return null;
  return matchScopeSubset(r.patient, r.versionIds, grant.grant.scopeCommitment)?.length ?? null;
}

interface Props {
  state: SentRequestsState;
  /** The clinician's permissions read from the chain, by lower-case grant id. */
  grants: Map<string, GrantRow>;
  /** False while the permissions are still being read from the chain: the approved count is not decided yet. */
  grantsReady: boolean;
  onRetry: () => void;
}

/**
 * The clinician's treatment requests (`GET /api/access-requests`), newest first, with their state:
 * Pending, Refused, then the linked grant's Active, Expired or Revoked as read by the gateway from the
 * chain (S5, FR-14). No health data: only who, how many versions, when and the state.
 */
export function SentRequests({ state, grants, grantsReady, onRetry }: Props) {
  if (USE_MOCK) {
    return <p className="notice notice-info">Requests are kept by the gateway, which this synthetic setup does not have, so none are listed.</p>;
  }
  if (state.kind === "loading") return <Loading label="Loading your requests…" />;
  if (state.kind === "unavailable") return <ServiceUnavailable detail={state.detail} onRetry={onRetry} />;
  if (state.list.length === 0) {
    return <EmptyState title="No requests sent" detail="Requests you send from “Request access” appear here with their state. This is not an error." />;
  }
  return (
    <div className="fit-wrap">
      <table className="table table-stack fit-table sent-table">
        <caption className="sr-only">Treatment requests you sent, newest first</caption>
        <thead>
          <tr>
            <th scope="col">Patient</th>
            <th scope="col">Record versions</th>
            <th scope="col">Asked for</th>
            <th scope="col">Sent (gateway time)</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {newestFirst(state.list).map((r) => {
            const key = statusKey(r);
            const b = BADGE[key] ?? { label: r.status, cls: "badge-neutral" };
            const grant = r.grantId ? grants.get(r.grantId.toLowerCase()) : undefined;
            const approved = approvedCount(r, grant);
            const approvedAttr = !r.grantId ? "" : approved !== null ? String(approved) : grantsReady ? "unknown" : "checking";
            return (
              <tr key={r.requestId} data-request-id={r.requestId.toLowerCase()} data-status={key}>
                <td data-label="Patient">
                  <span className="cell-stack">
                    <span>{recipientName(r.patient) ?? "Patient"}</span>
                    <span className="mono small muted" title={r.patient}>{shortHex(r.patient, 6, 4)}</span>
                  </span>
                </td>
                <td data-label="Record versions">
                  <span className="cell-stack" data-requested={r.versionIds.length} data-approved={approvedAttr}>
                    <span>Requested: <strong className="num">{r.versionIds.length}</strong></span>
                    {r.grantId && (
                      <span>
                        Approved:{" "}
                        {approved !== null ? (
                          <strong className="num">{approved}</strong>
                        ) : !grantsReady ? (
                          <span className="muted">checking…</span>
                        ) : (
                          <span className="muted" title="The permission's list could not be matched to this request's versions.">not known</span>
                        )}
                      </span>
                    )}
                  </span>
                </td>
                <td data-label="Asked for">{r.requestedDays} {r.requestedDays === 1 ? "day" : "days"}</td>
                <td data-label="Sent (gateway time)">{formatEpoch(r.requestedAt)}</td>
                <td data-label="Status">
                  <span className="cell-stack status-cell">
                    <span className={`badge status-badge ${b.cls}`}>{b.label}</span>
                    <span className="small muted">{explain(r, grant)}</span>
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
