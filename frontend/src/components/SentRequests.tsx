import { useCallback, useEffect, useState } from "react";
import { GatewayAuthError } from "../api/gateway";
import { USE_MOCK } from "../api/records";
import { loadAccessRequests, type AccessRequestItem } from "../api/requests";
import { SourceChip } from "./DataCards";
import { formatEpoch, shortHex } from "./format";
import { recipientName } from "./Recipient";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";

const BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "badge-warn" },
  "pending-grant": { label: "Approved, waiting for the chain", cls: "badge-warn" },
  refused: { label: "Refused", cls: "badge-neutral" },
  active: { label: "Active", cls: "badge-active" },
  expired: { label: "Expired", cls: "badge-expired" },
  revoked: { label: "Revoked", cls: "badge-revoked" },
};

type State = { kind: "loading" } | { kind: "ready"; list: AccessRequestItem[] } | { kind: "unavailable"; detail: string };

/**
 * The clinician's treatment requests (`GET /api/access-requests`) with their state: Pending, Refused,
 * then the linked grant's Active, Expired or Revoked as read by the gateway from the chain (S5, FR-14).
 * No health data: only who, how many versions, when and the state.
 */
export function SentRequests({ reloadKey }: { reloadKey: number }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const refresh = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "ready", list: (await loadAccessRequests()).filter((r) => r.kind === "treatment" && !r.demo) });
    } catch (e) {
      setState({ kind: "unavailable", detail: e instanceof GatewayAuthError ? e.message : "Your requests could not be loaded from the gateway." });
    }
  }, []);
  useEffect(() => {
    if (!USE_MOCK) void refresh();
  }, [refresh, reloadKey]);

  return (
    <section className="panel" aria-labelledby="req-heading">
      <header className="panel-head">
        <div className="row">
          <h2 id="req-heading">Requests you sent</h2>
          <SourceChip source={USE_MOCK ? "gateway" : "gateway-live"} />
        </div>
      </header>
      {USE_MOCK ? (
        <p className="notice notice-info">Requests are kept by the gateway, which this synthetic setup does not have, so none are listed.</p>
      ) : state.kind === "loading" ? (
        <Loading label="Loading your requests…" />
      ) : state.kind === "unavailable" ? (
        <ServiceUnavailable detail={state.detail} onRetry={() => void refresh()} />
      ) : state.list.length === 0 ? (
        <EmptyState title="No requests sent" detail="Requests you send from “Request access” appear here with their state." />
      ) : (
        <div className="fit-wrap">
          <table className="table table-stack fit-table sent-table">
            <thead>
              <tr>
                <th scope="col">Patient</th>
                <th scope="col">Versions</th>
                <th scope="col">Asked for</th>
                <th scope="col">Sent</th>
                <th scope="col">State</th>
              </tr>
            </thead>
            <tbody>
              {state.list.map((r) => {
                const key = r.status === "pending" && r.grantId ? "pending-grant" : r.status;
                const b = BADGE[key] ?? { label: r.status, cls: "badge-neutral" };
                return (
                  <tr key={r.requestId} data-request-id={r.requestId.toLowerCase()} data-status={key}>
                    <td data-label="Patient">
                      <span className="cell-stack">
                        <span>{recipientName(r.patient) ?? "Patient"}</span>
                        <span className="mono small muted" title={r.patient}>{shortHex(r.patient, 6, 4)}</span>
                      </span>
                    </td>
                    <td data-label="Versions" className="num">{r.versionIds.length}</td>
                    <td data-label="Asked for">{r.requestedDays} days</td>
                    <td data-label="Sent">{formatEpoch(r.requestedAt)}</td>
                    <td data-label="State"><span className={`badge ${b.cls}`}>{b.label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
