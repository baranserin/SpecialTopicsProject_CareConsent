import { useCallback, useEffect, useMemo, useState } from "react";
import { loadAccessRequests, type AccessRequestItem } from "../api/requests";
import { NotOfferedError } from "../api/gateway";
import { ServiceUnavailableError, USE_MOCK } from "../api/records";
import { rememberGrant } from "../chain/grantMemory";
import { MOCK_RECORDS } from "../mocks/mockData";
import { PURPOSE_LABEL, computeScopeCommitment, type Address, type Bytes32 } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { GrantForm } from "./GrantForm";
import { Modal } from "./Modal";
import { ResearchPayments } from "./ResearchPayments";
import { ResearchRequests } from "./ResearchRequests";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; requests: AccessRequestItem[] }
  | { kind: "unavailable"; detail: string }
  | { kind: "not-offered"; detail: string };

/** Looks up a readable name for a version id (synthetic records only). */
function versionLabel(versionId: string): string {
  for (const r of MOCK_RECORDS) {
    const i = r.versions.findIndex((v) => v.versionId === versionId);
    if (i >= 0) return `${r.title} · version ${i + 1}`;
  }
  return shortHex(versionId, 8, 6);
}

interface ReviewProps {
  request: AccessRequestItem;
  patient: Address;
  signBlock: string | null;
  onClose: () => void;
  onApproved: () => void;
}

/** Treatment approval: the patient may untick requested versions but never add new ones. */
function Review({ request, patient, signBlock, onClose, onApproved }: ReviewProps) {
  const [kept, setKept] = useState<Set<string>>(() => new Set(request.versionIds));
  const [busy, setBusy] = useState(false);
  const ids = useMemo(() => request.versionIds.filter((v) => kept.has(v)), [request.versionIds, kept]);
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
    <Modal title="Approve access request" locked={busy} onClose={onClose}>
      <fieldset className="field">
        <legend className="field-label">
          {request.requesterLabel} asked for these record versions. Untick any you do not want to share.
        </legend>
        {request.versionIds.map((v) => (
          <label key={v} className="check">
            <input type="checkbox" checked={kept.has(v)} disabled={busy} onChange={() => toggle(v)} /> {versionLabel(v)}
          </label>
        ))}
      </fieldset>
      {scope ? (
        <GrantForm
          patient={patient}
          scopeCommitment={scope}
          versionIds={ids as Bytes32[]}
          versionCount={ids.length}
          itemLabels={ids.map(versionLabel)}
          signBlock={signBlock}
          fixedRecipient={request.requester}
          fixedRecipientLabel={request.requesterLabel}
          onBusyChange={setBusy}
          onCancel={onClose}
          onCreated={(grantId) => {
            rememberGrant({ grantId, versionIds: ids as Bytes32[], savedAt: Date.now() });
            onApproved();
          }}
        />
      ) : (
        <p className="small error-text" role="alert">
          Select at least one version to approve.
        </p>
      )}
    </Modal>
  );
}

interface RequestInboxProps {
  patient: Address;
  /** True when signed in on the local chain (research requests are then read from the chain). */
  live: boolean;
  signBlock: string | null;
  onGrantCreated: () => void;
}

/** Requests tab: treatment requests (separate section) and research requests (separate approval). */
export function RequestInbox({ patient, live, signBlock, onGrantCreated }: RequestInboxProps) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [open, setOpen] = useState<string | null>(null);
  const [refused, setRefused] = useState<Set<string>>(() => new Set());
  const [approved, setApproved] = useState<Set<string>>(() => new Set());

  const refresh = useCallback(async () => {
    setLoad({ kind: "loading" });
    try {
      setLoad({ kind: "ready", requests: await loadAccessRequests() });
    } catch (e) {
      if (e instanceof NotOfferedError) {
        setLoad({ kind: "not-offered", detail: e.message });
        return;
      }
      setLoad({
        kind: "unavailable",
        detail: e instanceof ServiceUnavailableError ? e.message : "The requests could not be loaded.",
      });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const pending = load.kind === "ready" ? load.requests.filter((r) => !refused.has(r.requestId)) : [];
  const reviewing = pending.find((r) => r.requestId === open) ?? null;

  return (
    <div className="stack">
      <section className="panel" aria-labelledby="treatment-heading">
        <header className="panel-head">
          <h2 id="treatment-heading">
            Treatment requests <span className="badge badge-treatment">Treatment</span>
          </h2>
          <p className="small muted">Clinicians ask for access to selected record versions. Nothing is shared until you approve.</p>
          {USE_MOCK && (
            <p className="notice notice-info" role="note">
              Requests come from the gateway, which is not connected in this setup. Requests shown here are synthetic demo data.
            </p>
          )}
        </header>

        {load.kind === "loading" && <Loading label="Loading requests…" />}
        {load.kind === "unavailable" && <ServiceUnavailable detail={load.detail} onRetry={() => void refresh()} />}
        {load.kind === "not-offered" && (
          <p className="notice notice-info" role="note">
            {load.detail} You can still share records yourself from My records.
          </p>
        )}
        {load.kind === "ready" && pending.length === 0 && (
          <EmptyState title="No treatment requests" detail="Nobody is waiting for your approval. This is not an error." />
        )}
        {load.kind === "ready" && pending.length > 0 && (
          <ul className="item-list">
            {pending.map((r) => (
              <li key={r.requestId} className="item item-treatment">
                <div className="row item-head">
                  <strong>{r.requesterLabel}</strong>
                  <span className="badges">
                    <span className="badge badge-demo">Demo data</span>
                    {approved.has(r.requestId) ? (
                      <span className="badge badge-ok">Approved</span>
                    ) : (
                      <span className="badge badge-warn">Waiting for your decision</span>
                    )}
                  </span>
                </div>
                <dl className="kv small">
                  <dt>Wallet</dt>
                  <dd className="mono" title={r.requester}>{shortHex(r.requester, 8, 6)}</dd>
                  <dt>Purpose</dt>
                  <dd>{PURPOSE_LABEL[r.purpose]}</dd>
                  <dt>Record versions</dt>
                  <dd>
                    <ul className="plain-list">
                      {r.versionIds.map((v) => (
                        <li key={v}>{versionLabel(v)}</li>
                      ))}
                    </ul>
                  </dd>
                  <dt>Requested access</dt>
                  <dd>{r.requestedDays} days</dd>
                  <dt>Received</dt>
                  <dd>{formatEpoch(r.requestedAt)}</dd>
                </dl>
                {!approved.has(r.requestId) && (
                  <div className="item-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setRefused((prev) => new Set(prev).add(r.requestId))}
                    >
                      Refuse
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setOpen(r.requestId)}>
                      Review and approve…
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {reviewing && (
          <Review
            request={reviewing}
            patient={patient}
            signBlock={signBlock}
            onClose={() => setOpen(null)}
            onApproved={() => {
              setApproved((prev) => new Set(prev).add(reviewing.requestId));
              onGrantCreated();
            }}
          />
        )}
      </section>

      <ResearchRequests patient={patient} live={live} signBlock={signBlock} />
      <ResearchPayments patient={patient} live={live} />
    </div>
  );
}
