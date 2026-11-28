import { useCallback, useEffect, useMemo, useState } from "react";
import { loadAccessRequests, type AccessRequestItem } from "../api/requests";
import { ServiceUnavailableError } from "../api/records";
import { MOCK_RECORDS } from "../mocks/mockData";
import { PURPOSE_LABEL, computeScopeCommitment, type Address, type Bytes32 } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { GrantForm } from "./GrantForm";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; requests: AccessRequestItem[] }
  | { kind: "unavailable"; detail: string };

/** Looks up a readable name for a version id (synthetic records only). */
function versionLabel(versionId: string): string {
  for (const r of MOCK_RECORDS) {
    const i = r.versions.findIndex((v) => v.versionId === versionId);
    if (i >= 0) return `${r.title} · v${i + 1}`;
  }
  return shortHex(versionId, 8, 6);
}

interface ReviewProps {
  request: AccessRequestItem;
  patient: Address;
  canSign: boolean;
  onClose: () => void;
  onApproved: () => void;
}

/** P3 for a request: the patient may untick requested versions but never add new ones. */
function Review({ request, patient, canSign, onClose, onApproved }: ReviewProps) {
  const [kept, setKept] = useState<Set<string>>(() => new Set(request.versionIds));
  const ids = request.versionIds.filter((v) => kept.has(v));
  const scope = useMemo(() => {
    if (ids.length === 0) return null;
    try {
      return computeScopeCommitment(patient, ids) as Bytes32;
    } catch {
      return null;
    }
  }, [ids, patient]);

  const toggle = (v: string) =>
    setKept((prev) => {
      const next = new Set(prev);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return next;
    });

  return (
    <div className="review">
      <fieldset className="field">
        <legend className="field-label">Requested versions (untick to share less)</legend>
        {request.versionIds.map((v) => (
          <label key={v} className="small">
            <input type="checkbox" checked={kept.has(v)} onChange={() => toggle(v)} /> {versionLabel(v)}
          </label>
        ))}
      </fieldset>
      {scope ? (
        <GrantForm
          patient={patient}
          scopeCommitment={scope}
          versionCount={ids.length}
          canSign={canSign}
          fixedRecipient={request.requester}
          fixedRecipientLabel={request.requesterLabel}
          itemLabels={ids.map(versionLabel)}
          onCancel={onClose}
          onCreated={onApproved}
        />
      ) : (
        <p className="small error-text" role="alert">Select at least one version to approve.</p>
      )}
    </div>
  );
}

/** P2: pending access requests. Refusing a treatment request is off-chain and needs no transaction. */
export function RequestInbox({
  patient,
  canSign,
  onGrantCreated,
}: {
  patient: Address;
  canSign: boolean;
  onGrantCreated: () => void;
}) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [open, setOpen] = useState<string | null>(null);
  const [refused, setRefused] = useState<Set<string>>(() => new Set());
  const [approved, setApproved] = useState<Set<string>>(() => new Set());

  const refresh = useCallback(async () => {
    setLoad({ kind: "loading" });
    try {
      setLoad({ kind: "ready", requests: await loadAccessRequests() });
    } catch (e) {
      setLoad({
        kind: "unavailable",
        detail: e instanceof ServiceUnavailableError ? e.message : "The requests could not be loaded.",
      });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (load.kind === "loading") return <Loading label="Loading requests…" />;
  if (load.kind === "unavailable") return <ServiceUnavailable detail={load.detail} onRetry={() => void refresh()} />;

  const pending = load.requests.filter((r) => !refused.has(r.requestId));
  const waiting = pending.filter((r) => !approved.has(r.requestId)).length;
  if (pending.length === 0) {
    return <EmptyState title="No pending requests" detail="Nobody is waiting for your approval. This is not an error." />;
  }

  return (
    <section className="panel" aria-labelledby="requests-heading">
      <header className="panel-head">
        <h2 id="requests-heading">Access requests ({waiting} pending)</h2>
        <p className="small muted">Requests are synthetic demo data. Nothing is shared until you confirm a grant in MetaMask.</p>
      </header>
      <ul className="grant-list">
        {pending.map((r) => (
          <li key={r.requestId} className="grant-item">
            <div className="row">
              <strong>{r.requesterLabel}</strong>
              {approved.has(r.requestId) ? (
                <span className="badge badge-active">Approved</span>
              ) : (
                <span className="badge badge-warn">Pending</span>
              )}
            </div>
            <dl className="kv small">
              <dt>Wallet</dt>
              <dd className="mono" title={r.requester}>{shortHex(r.requester, 8, 6)}</dd>
              <dt>Purpose</dt>
              <dd>{PURPOSE_LABEL[r.purpose]}</dd>
              <dt>Versions</dt>
              <dd>{r.versionIds.length} requested · {r.requestedDays} days</dd>
              <dt>Requested</dt>
              <dd>{formatEpoch(r.requestedAt)}</dd>
            </dl>
            {open === r.requestId ? (
              <Review
                request={r}
                patient={patient}
                canSign={canSign}
                onClose={() => setOpen(null)}
                onApproved={() => {
                  setApproved((prev) => new Set(prev).add(r.requestId));
                  onGrantCreated();
                }}
              />
            ) : (
              <div className="row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setRefused((prev) => new Set(prev).add(r.requestId))}
                >
                  Refuse
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setOpen(r.requestId)}>
                  Review
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
