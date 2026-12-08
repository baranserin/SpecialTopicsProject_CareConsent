import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessDeniedError, GatewayAuthError, NotOfferedError, ValidationError } from "../api/gateway";
import { ServiceUnavailableError, USE_MOCK, loadPatientRecords } from "../api/records";
import { linkGrantToRequest, loadAccessRequests, newestFirst, refuseRequest, type AccessRequestItem } from "../api/requests";
import { listGrants, type GrantRow } from "../chain/grants";
import { matchScopeSubset } from "../chain/scopeMatch";
import { rememberGrant } from "../chain/grantMemory";
import { MOCK_RECORDS } from "../mocks/mockData";
import { PURPOSE_LABEL, computeScopeCommitment, type Address, type Bytes32 } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { GrantForm } from "./GrantForm";
import { Modal } from "./Modal";
import { ResearchPayments } from "./ResearchPayments";
import { ResearchRequests } from "./ResearchRequests";
import { Tabs, tabPanelProps } from "./Tabs";
import { useSearchParams } from "react-router-dom";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; requests: AccessRequestItem[] }
  | { kind: "unavailable"; detail: string }
  | { kind: "not-offered"; detail: string };

type Labeller = (versionId: string) => string;

/** "Title · version n" from the patient's own records (live) or the synthetic ones; the short id otherwise. */
function labellerFor(records: { title: string; versions: { versionId: string }[] }[]): Labeller {
  const map = new Map<string, string>();
  for (const r of records) r.versions.forEach((v, i) => map.set(v.versionId.toLowerCase(), `${r.title} · version ${i + 1}`));
  return (id) => map.get(id.toLowerCase()) ?? shortHex(id, 8, 6);
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Waiting for your decision", cls: "badge-warn" },
  "pending-grant": { label: "Approved, waiting for the chain", cls: "badge-warn" },
  refused: { label: "Refused", cls: "badge-neutral" },
  active: { label: "Active", cls: "badge-active" },
  expired: { label: "Expired", cls: "badge-expired" },
  revoked: { label: "Revoked", cls: "badge-revoked" },
};
const statusKey = (r: AccessRequestItem) => (r.status === "pending" && r.grantId ? "pending-grant" : r.status);
const isOpen = (r: AccessRequestItem) => r.status === "pending" && !r.grantId;

/** Fixed wording for a failed link of a confirmed grant to its request. The grant itself exists. */
export function linkErrorMessage(e: unknown): string {
  if (e instanceof GatewayAuthError) return "Your gateway session ended. Sign in again and link the permission from Requests.";
  if (e instanceof ValidationError)
    return "The gateway did not accept this permission for the request: it must be an active Treatment permission to this clinician, for requested versions only. The permission is on the chain; you can end it under “Shared with others”.";
  if (e instanceof AccessDeniedError) return "The gateway refused to link this request to your account.";
  return "The permission is confirmed on the chain, but the gateway could not record it for the request. Try again: linking is safe to repeat.";
}

type LinkState = { phase: "idle" | "linking" | "linked" } | { phase: "failed"; grantId: Bytes32; message: string };

interface ReviewProps {
  request: AccessRequestItem;
  patient: Address;
  signBlock: string | null;
  label: Labeller;
  onClose: () => void;
  onApproved: () => void;
}

/** Treatment approval: the patient may untick requested versions but never add new ones (C04). */
function Review({ request, patient, signBlock, label, onClose, onApproved }: ReviewProps) {
  const [kept, setKept] = useState<Set<string>>(() => new Set(request.versionIds));
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<LinkState>({ phase: "idle" });
  const ids = useMemo(() => request.versionIds.filter((v) => kept.has(v)), [request.versionIds, kept]);
  const scope = useMemo(() => {
    if (ids.length === 0) return null;
    try {
      return computeScopeCommitment(patient, ids) as Bytes32;
    } catch {
      return null;
    }
  }, [ids, patient]);
  const created = link.phase !== "idle";

  const toggle = (v: string) =>
    setKept((prev) => {
      const next = new Set(prev);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return next;
    });

  async function linkGrant(grantId: Bytes32) {
    if (request.demo) {
      setLink({ phase: "linked" });
      onApproved();
      return;
    }
    setLink({ phase: "linking" });
    try {
      await linkGrantToRequest(request.requestId, grantId);
      setLink({ phase: "linked" });
      onApproved();
    } catch (e) {
      setLink({ phase: "failed", grantId, message: linkErrorMessage(e) });
    }
  }

  const linkNote =
    link.phase === "linking" ? (
      <p className="notice notice-info" role="status">Recording the permission for this request at the gateway…</p>
    ) : link.phase === "linked" ? (
      <p className="notice notice-ok" role="status" data-link="linked">
        The request is approved. The clinician now sees it as Active.
      </p>
    ) : link.phase === "failed" ? (
      <div className="notice notice-error" role="alert" data-link="failed">
        <p>{link.message}</p>
        <button type="button" className="btn btn-sm" onClick={() => void linkGrant(link.grantId)}>Try linking again</button>
      </div>
    ) : null;

  return (
    <Modal title="Review treatment request" showTitle locked={busy || link.phase === "linking"} onClose={onClose}>
      {!created && (
        <fieldset className="field" disabled={busy}>
          <legend className="field-label">
            {request.requesterLabel} asked for these record versions. Untick any you do not want to share; you cannot add others.
          </legend>
          {request.versionIds.map((v) => (
            <label key={v} className="check">
              <input type="checkbox" checked={kept.has(v)} onChange={() => toggle(v)} /> {label(v)}
            </label>
          ))}
          {request.requestedDays !== null && (
            <p className="callout" data-requested-days={request.requestedDays}>
              <span>
                <strong>The clinician asked for {request.requestedDays} {request.requestedDays === 1 ? "day" : "days"}.</strong> You choose how long below; it can be shorter.
              </span>
            </p>
          )}
        </fieldset>
      )}
      {scope ? (
        <GrantForm
          patient={patient}
          scopeCommitment={scope}
          versionIds={ids as Bytes32[]}
          versionCount={ids.length}
          itemLabels={ids.map(label)}
          signBlock={signBlock}
          fixedRecipient={request.requester}
          fixedRecipientLabel={request.requesterLabel}
          onBusyChange={setBusy}
          onCancel={onClose}
          onCreated={(grantId) => {
            rememberGrant({ grantId, versionIds: ids as Bytes32[], savedAt: Date.now() });
            void linkGrant(grantId);
          }}
          doneNote={linkNote}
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
  const [refusing, setRefusing] = useState<AccessRequestItem | null>(null);
  const [refuseState, setRefuseState] = useState<{ phase: "idle" | "sending" } | { phase: "failed"; message: string }>({ phase: "idle" });
  const [label, setLabel] = useState<Labeller>(() => labellerFor(USE_MOCK ? MOCK_RECORDS : []));
  // The FHIR type of each of the patient's versions (to say when a research field cannot apply).
  const [types, setTypes] = useState<Map<string, string>>(() => new Map());
  const [researchWaiting, setResearchWaiting] = useState<number | null>(null);
  const [params, setParams] = useSearchParams();
  const tab: "treatment" | "research" = params.get("tab") === "research" ? "research" : "treatment";
  const [demoRefused, setDemoRefused] = useState<Set<string>>(() => new Set());
  // The patient's own permissions (chain), to tell how many requested versions each approval covers.
  const [grants, setGrants] = useState<Map<string, GrantRow>>(() => new Map());

  const refresh = useCallback(async () => {
    setLoad({ kind: "loading" });
    if (live && !USE_MOCK) {
      listGrants(patient).then(
        ({ rows }) => setGrants(new Map(rows.map((r) => [r.grant.grantId.toLowerCase(), r]))),
        () => setGrants(new Map()),
      );
    }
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
  }, [live, patient]);

  useEffect(() => {
    void refresh();
    // Readable names for the requested versions come from the patient's own records.
    if (!USE_MOCK)
      loadPatientRecords().then(
        (r) => {
          setLabel(() => labellerFor(r));
          setTypes(new Map(r.flatMap((rec) => rec.versions.map((v) => [v.versionId.toLowerCase(), v.resourceType] as const))));
        },
        () => undefined,
      );
  }, [refresh]);

  const treatment = load.kind === "ready" ? load.requests.filter((r) => r.kind === "treatment" && !demoRefused.has(r.requestId)) : [];
  const waiting = newestFirst(treatment.filter(isOpen));
  const earlier = newestFirst(treatment.filter((r) => !isOpen(r)));
  const approvedOf = (r: AccessRequestItem) => {
    const g = r.grantId ? grants.get(r.grantId.toLowerCase()) : undefined;
    return g ? matchScopeSubset(patient, r.versionIds, g.grant.scopeCommitment)?.length ?? null : null;
  };
  const reviewing = waiting.find((r) => r.requestId === open) ?? null;

  async function confirmRefuse() {
    if (!refusing) return;
    if (refusing.demo) {
      setDemoRefused((s) => new Set(s).add(refusing.requestId));
      setRefusing(null);
      return;
    }
    setRefuseState({ phase: "sending" });
    try {
      await refuseRequest(refusing.requestId);
      setRefusing(null);
      setRefuseState({ phase: "idle" });
      void refresh();
    } catch (e) {
      setRefuseState({
        phase: "failed",
        message:
          e instanceof ValidationError
            ? "This request is no longer waiting for a decision. Refresh to see its state."
            : e instanceof GatewayAuthError
              ? "Your gateway session ended. Sign in again, then refuse."
              : "The gateway could not record the refusal. Nothing was shared. Try again.",
      });
    }
  }

  return (
    <div className="stack">
      <Tabs<"treatment" | "research">
        label="Requests by kind"
        idBase="requests"
        value={tab}
        onChange={(t) => setParams(t === "research" ? { tab: "research" } : {}, { replace: true })}
        items={[
          { id: "treatment", label: "Treatment requests", alert: load.kind === "ready" ? waiting.length : undefined, alertLabel: "waiting for your decision" },
          { id: "research", label: "Research requests", alert: researchWaiting ?? undefined, alertLabel: "waiting for your decision" },
        ]}
      />
      <div {...tabPanelProps("requests", "treatment")} hidden={tab !== "treatment"}>
      <section className="panel" aria-labelledby="treatment-heading">
        <header className="panel-head">
          <div className="row">
            <h2 id="treatment-heading">
              Treatment requests <span className="badge badge-treatment">Treatment</span>
            </h2>
            {!USE_MOCK && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh()} disabled={load.kind === "loading"}>
                Refresh
              </button>
            )}
          </div>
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
        {load.kind === "ready" && waiting.length === 0 && (
          <EmptyState title="No treatment requests waiting" detail="Nobody is waiting for your approval. This is not an error." />
        )}
        {load.kind === "ready" && waiting.length > 0 && (
          <ul className="item-list">
            {waiting.map((r) => (
              <li key={r.requestId} className="item item-treatment" data-request-id={r.requestId.toLowerCase()}>
                <div className="row item-head">
                  <strong>{r.requesterLabel}</strong>
                  <span className="badges">
                    {r.demo && <span className="badge badge-demo">Demo data</span>}
                    <span className={`badge ${STATUS_BADGE.pending.cls}`}>{STATUS_BADGE.pending.label}</span>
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
                        <li key={v}>{label(v)}</li>
                      ))}
                    </ul>
                  </dd>
                  <dt>Requested access</dt>
                  <dd>{r.requestedDays} days</dd>
                  <dt>Received</dt>
                  <dd>{formatEpoch(r.requestedAt)} (gateway time)</dd>
                </dl>
                <div className="item-actions">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => { setRefuseState({ phase: "idle" }); setRefusing(r); }}>
                    Refuse
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setOpen(r.requestId)}>
                    Review and approve
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {load.kind === "ready" && earlier.length > 0 && (
          <details className="tech" open>
            <summary>Earlier requests ({earlier.length})</summary>
            <ul className="item-list">
              {earlier.map((r) => {
                const b = STATUS_BADGE[statusKey(r)] ?? { label: r.status, cls: "badge-neutral" };
                return (
                  <li key={r.requestId} className="item" data-request-id={r.requestId.toLowerCase()} data-status={statusKey(r)}>
                    <div className="row item-head">
                      <strong>{r.requesterLabel}</strong>
                      <span className={`badge ${b.cls}`}>{b.label}</span>
                    </div>
                    <p className="small muted" data-requested={r.versionIds.length} data-approved={approvedOf(r) ?? ""}>
                      Requested: {r.versionIds.length}
                      {r.grantId && <> · Approved: {approvedOf(r) ?? "not known"}</>} · {r.requestedDays} days asked · received {formatEpoch(r.requestedAt)}
                      {r.grantId && <> · permission <span className="mono" title={r.grantId}>{shortHex(r.grantId, 8, 6)}</span></>}
                    </p>
                  </li>
                );
              })}
            </ul>
          </details>
        )}
        {reviewing && (
          <Review
            request={reviewing}
            patient={patient}
            signBlock={signBlock}
            label={label}
            onClose={() => {
              setOpen(null);
              void refresh();
            }}
            onApproved={onGrantCreated}
          />
        )}
        {refusing && (
          <Modal title="Refuse this request?" showTitle locked={refuseState.phase === "sending"} onClose={() => setRefusing(null)}>
            <div className="wizard">
              <p>
                {refusing.requesterLabel} will see this request as refused. Nothing is shared, and no transaction is needed. The clinician can
                send a new request later.
              </p>
              {refuseState.phase === "failed" && <p className="notice notice-error" role="alert">{refuseState.message}</p>}
              <div className="wizard-actions">
                <button type="button" className="btn btn-outline" onClick={() => setRefusing(null)} disabled={refuseState.phase === "sending"}>
                  Keep it
                </button>
                <button type="button" className="btn" onClick={() => void confirmRefuse()} disabled={refuseState.phase === "sending"}>
                  {refuseState.phase === "sending" ? "Refusing…" : "Refuse request"}
                </button>
              </div>
            </div>
          </Modal>
        )}
      </section>
      </div>

      <div {...tabPanelProps("requests", "research")} hidden={tab !== "research"} className="stack">
        <ResearchRequests
          patient={patient}
          live={live}
          signBlock={signBlock}
          terms={load.kind === "ready" ? load.requests.filter((r) => r.kind === "research") : null}
          label={label}
          typeOf={(v) => types.get(v.toLowerCase()) ?? null}
          onWaitingCount={setResearchWaiting}
        />
        <ResearchPayments patient={patient} live={live} />
      </div>
    </div>
  );
}
