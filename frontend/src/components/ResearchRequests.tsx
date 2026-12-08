import { useCallback, useEffect, useState, type ReactNode } from "react";
import { USE_MOCK } from "../api/records";
import { fieldLabel, versionsWithoutFields } from "../api/research";
import type { AccessRequestItem } from "../api/requests";
import { createGrant, listGrants, readNextBlockTime } from "../chain/grants";
import { listResearchRequests, refuseResearch, type ResearchRequestRow } from "../chain/research";
import type { TxState } from "../chain/transactions";
import { ANVIL_ACCOUNTS } from "../mocks/mockData";
import { GrantStatus, Purpose, RequestStatus, type Address, type Bytes32 } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { Modal } from "./Modal";
import { Recipient } from "./Recipient";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";
import { TxProgress } from "./TxProgress";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; rows: ResearchRequestRow[] }
  | { kind: "unavailable"; detail: string };

const STATUS_TEXT: Record<number, { label: string; className: string }> = {
  [RequestStatus.Funded]: { label: "Waiting for your decision", className: "badge-warn" },
  [RequestStatus.Refused]: { label: "Refused", className: "badge-neutral" },
  [RequestStatus.Settled]: { label: "Completed", className: "badge-ok" },
  [RequestStatus.Refunded]: { label: "Refunded to researcher", className: "badge-neutral" },
  [RequestStatus.Expired]: { label: "Expired", className: "badge-neutral" },
};

/** One synthetic request so the preview shows the research layout. It is labelled and never actionable. */
function demoRow(): ResearchRequestRow {
  return {
    requestId: "0x00000000000000000000000000000000000000000000000000000000000de300" as Bytes32,
    researcher: ANVIL_ACCOUNTS.researcher,
    patient: ANVIL_ACCOUNTS.patient,
    scopeCommitment: "0x00000000000000000000000000000000000000000000000000000000000de301" as Bytes32,
    fee: 50n,
    fundedAt: 1_795_000_000,
    expiresAt: 1_795_000_000 + 14 * 24 * 3600,
    status: RequestStatus.Funded,
    settledReleaseId: ("0x" + "0".repeat(64)) as Bytes32,
    settledAt: 0,
  };
}

interface ResearchRequestsProps {
  patient: Address;
  /** True when signed in on the local chain: real requests are read from ResearchSettlement. */
  live: boolean;
  signBlock: string | null;
  /** Research items from `GET /api/access-requests`: the fixed terms (purpose, fields, versions). Null when not loaded. */
  terms?: AccessRequestItem[] | null;
  /** Turns an opaque version id into the patient's own record name. */
  label?: (versionId: string) => string;
  /** The FHIR type of one of the patient's versions, when known (for the field warning). */
  typeOf?: (versionId: string) => string | null;
  /** Called with the number of research requests waiting for the patient's decision. */
  onWaitingCount?: (n: number | null) => void;
}

/**
 * Research requests are always a separate decision from treatment sharing: they have their own
 * purpose, their own permission and a test-credit fee. Test credits have no monetary value.
 */
export function ResearchRequests({
  patient,
  live,
  signBlock,
  terms = null,
  label = (id) => shortHex(id, 8, 6),
  typeOf = () => null,
  onWaitingCount,
}: ResearchRequestsProps) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [target, setTarget] = useState<ResearchRequestRow | null>(null);
  const [approve, setApprove] = useState<{ row: ResearchRequestRow; terms: AccessRequestItem } | null>(null);
  const [approvedGrant, setApprovedGrant] = useState<Bytes32 | null>(null);
  // Active Research grants by "researcher|commitment": the request stays Funded on chain until the
  // export is paid, so this is what tells the patient that they already approved it.
  const [approvedKeys, setApprovedKeys] = useState<Set<string>>(new Set());
  const keyOf = (researcher: string, scope: string) => `${researcher.toLowerCase()}|${scope.toLowerCase()}`;
  const termsOf = (id: Bytes32) => terms?.find((t) => t.requestId.toLowerCase() === id.toLowerCase() && t.studyPurpose) ?? null;
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!live) {
      setLoad({ kind: "ready", rows: [demoRow()] });
      return;
    }
    setLoad({ kind: "loading" });
    try {
      const [rows, grants] = await Promise.all([listResearchRequests(patient), listGrants(patient)]);
      setApprovedKeys(new Set(grants.rows.filter((g) => g.grant.purpose === Purpose.Research && g.status === GrantStatus.Active).map((g) => keyOf(g.grant.grantee, g.grant.scopeCommitment))));
      setLoad({ kind: "ready", rows });
    } catch {
      setLoad({
        kind: "unavailable",
        detail: "Research requests could not be read from the chain. Check that Anvil is running and the contracts are deployed.",
      });
    }
  }, [live, patient]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!onWaitingCount) return;
    onWaitingCount(
      load.kind === "ready" && live
        ? load.rows.filter((r) => r.status === RequestStatus.Funded && !approvedKeys.has(keyOf(r.researcher, r.scopeCommitment))).length
        : null,
    );
  }, [load, approvedKeys, live, onWaitingCount]);

  const busy = tx.phase === "awaiting-signature" || tx.phase === "pending";

  /** A separate Research grant over exactly the funded commitment, valid until the request ends (chain time). */
  async function confirmApprove() {
    if (!approve) return;
    // The time of the block the grant will be in (the latest block can be hours old on a local chain).
    // A failure here is shown in the dialog; nothing was signed.
    let now: number;
    try {
      now = await readNextBlockTime();
    } catch {
      setTx({ phase: "failed", label: "Approve research", message: "The chain time could not be read, so nothing was signed. Check the connection to the local chain, then try again." });
      return;
    }
    if (approve.row.expiresAt - now < 120) {
      setTx({ phase: "failed", label: "Approve research", message: "This request ends in less than two minutes, so it can no longer be approved. Nothing was signed." });
      return;
    }
    const result = await createGrant(
      { patient, grantee: approve.row.researcher, purpose: Purpose.Research, scopeCommitment: approve.row.scopeCommitment, durationSeconds: approve.row.expiresAt - now - 15 },
      setTx,
    );
    if (result.tx.phase === "confirmed") {
      setApprovedGrant(result.grantId);
      setNotice("Research sharing approved on the chain. The researcher can now ask the gateway for the export once; you are paid after it is delivered.");
      await refresh();
    }
  }

  async function confirmRefuse() {
    if (!target) return;
    const result = await refuseResearch(target.requestId, patient, setTx);
    if (result.phase === "confirmed") {
      setNotice("Research request refused. The test credits were returned to the researcher.");
      setTarget(null);
      await refresh();
    }
  }

  return (
    <section className="panel" aria-labelledby="research-heading">
      <header className="panel-head">
        <div className="row">
          <h2 id="research-heading">
            Research requests <span className="badge badge-research">Research</span>
          </h2>
          {live && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh()}>
              Refresh
            </button>
          )}
        </div>
        <p className="small muted">
          Research is separate from treatment. A treatment permission never covers research, and each research request
          needs its own approval. Fees are <strong>test credits with no monetary value</strong>.
        </p>
        {!live && (
          <p className="notice notice-info" role="note">
            Preview: this request is synthetic demo data.
          </p>
        )}
        {notice && (
          <p className="notice notice-ok" role="status">
            {notice}
          </p>
        )}
      </header>

      {load.kind === "loading" && <Loading label="Loading research requests…" />}
      {load.kind === "unavailable" && <ServiceUnavailable detail={load.detail} onRetry={() => void refresh()} />}
      {load.kind === "ready" && load.rows.length === 0 && (
        <EmptyState title="No research requests" detail="No researcher has asked for your records. This is not an error." />
      )}
      {load.kind === "ready" && load.rows.length > 0 && (() => {
        const isCurrent = (r: ResearchRequestRow) => r.status === RequestStatus.Funded;
        const current = load.rows.filter(isCurrent);
        const earlier = load.rows.filter((r) => !isCurrent(r));
        const renderItem = (r: ResearchRequestRow): ReactNode => {
            const approvedAlready = r.status === RequestStatus.Funded && approvedKeys.has(keyOf(r.researcher, r.scopeCommitment));
            const st = approvedAlready
              ? { label: "Approved, waiting for the export", className: "badge-active" }
              : STATUS_TEXT[r.status] ?? { label: "Unknown", className: "badge-neutral" };
            const open = r.status === RequestStatus.Funded && !approvedAlready;
            const t0 = termsOf(r.requestId);
            const noValue = t0 && open ? versionsWithoutFields(t0.versionIds, t0.fields ?? [], typeOf) : [];
            return (
              <li key={r.requestId} className="item item-research" data-request-id={r.requestId.toLowerCase()} data-approved={approvedAlready ? "yes" : "no"}>
                <div className="row item-head">
                  <strong>
                    Researcher <Recipient address={r.researcher} />
                  </strong>
                  <span className="badges">
                    {!live && <span className="badge badge-demo">Demo data</span>}
                    <span className={`badge ${st.className}`}>{st.label}</span>
                  </span>
                </div>
                <dl className="kv small">
                  <dt>Purpose</dt>
                  <dd>
                    <strong>Research</strong> <span className="muted">· not treatment</span>
                  </dd>
                  <dt>Offered fee</dt>
                  <dd>
                    {r.fee.toString()} test credits <span className="muted">(no monetary value)</span>
                  </dd>
                  <dt>Request ends</dt>
                  <dd>{formatEpoch(r.expiresAt)}</dd>
                  {(() => {
                    const t = termsOf(r.requestId);
                    if (t) {
                      return (
                        <>
                          <dt>Study purpose</dt>
                          <dd data-terms="study-purpose">{t.studyPurpose}</dd>
                          <dt>Fields</dt>
                          <dd>{(t.fields ?? []).map(fieldLabel).join(", ")}</dd>
                          <dt>Record versions</dt>
                          <dd>
                            <ul className="version-ids" aria-label="Requested record versions">
                              {t.versionIds.map((v) => <li key={v} title={v}>{label(v)}</li>)}
                            </ul>
                          </dd>
                        </>
                      );
                    }
                    return (
                      <>
                        <dt>Record versions</dt>
                        <dd className="muted" data-terms="missing">
                          {!live || USE_MOCK
                            ? "Not shown here: the requested versions and fields come from the gateway, which this setup does not have."
                            : terms === null
                              ? "The terms could not be loaded from the gateway. Refresh to try again."
                              : "The researcher has not sent the study purpose, fields and versions yet. You can refuse now, or wait for the terms to approve."}
                        </dd>
                      </>
                    );
                  })()}
                </dl>
                <details className="tech">
                  <summary>Technical details</summary>
                  <dl className="kv small">
                    <dt>Request ID</dt>
                    <dd className="mono" title={r.requestId}>{shortHex(r.requestId, 12, 10)}</dd>
                    <dt>Scope commitment</dt>
                    <dd className="mono" title={r.scopeCommitment}>{shortHex(r.scopeCommitment, 12, 10)}</dd>
                  </dl>
                </details>
                {open && (
                  <div className="item-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={!live}
                      onClick={() => {
                        setTx({ phase: "idle" });
                        setTarget(r);
                      }}
                    >
                      Refuse
                    </button>
                    {(() => {
                      const t = termsOf(r.requestId);
                      return (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={!live || !t}
                            aria-describedby={t ? undefined : `why-${r.requestId}`}
                            onClick={() => {
                              if (!t) return;
                              setTx({ phase: "idle" });
                              setApprovedGrant(null);
                              setApprove({ row: r, terms: t });
                            }}
                          >
                            Review and approve research
                          </button>
                          {!t && (
                            <p id={`why-${r.requestId}`} className="small muted">
                              You can only approve what you can see: approval opens once the study purpose, fields and versions are shown here.
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
                {noValue.length > 0 && (
                  <p className="notice notice-warn" data-field-warning="yes">
                    <strong>{noValue.length === t0!.versionIds.length ? "None of these records" : `${noValue.length} of these records`} can hold the requested fields.</strong>{" "}
                    {noValue.map(label).join(", ")} {noValue.length === 1 ? "has" : "have"} no {(t0!.fields ?? []).map(fieldLabel).join(" or ")}, so the export
                    would carry no value for {noValue.length === 1 ? "it" : "them"}. You can still decide; refusing returns the fee to the researcher.
                  </p>
                )}
              </li>
            );
        };
        return (
          <>
            {current.length > 0 ? (
              <ul className="item-list">{current.map(renderItem)}</ul>
            ) : (
              <EmptyState title="No research request is waiting" detail="Nothing needs your decision. This is not an error." />
            )}
            {earlier.length > 0 && (
              <details className="tech earlier-requests" data-earlier="research">
                <summary>Earlier research requests ({earlier.length})</summary>
                <ul className="item-list">{earlier.map(renderItem)}</ul>
              </details>
            )}
          </>
        );
      })()}

      {approve && (
        <Modal title="Review research request" showTitle locked={busy} onClose={() => setApprove(null)}>
          <div className="wizard" data-approve={approvedGrant ? "done" : "open"}>
            {approvedGrant ? (
              <>
                <h3>Research sharing approved</h3>
                <p className="notice notice-ok" role="status">
                  Confirmed on the chain. This is a separate Research permission; it does not change any treatment sharing.
                </p>
                <ul className="fact-list">
                  <li>The gateway sends the researcher only the fields listed, without your name or identifiers, once.</li>
                  <li>Your {approve.row.fee.toString()} test credits are paid only after that export was delivered.</li>
                  <li>You can still revoke it under Shared with others before the export; copies already released cannot be recalled.</li>
                </ul>
                <div className="wizard-actions">
                  <button type="button" className="btn" onClick={() => setApprove(null)}>Done</button>
                </div>
              </>
            ) : (
              <>
                <h3>Approve this research request?</h3>
                <dl className="kv small">
                  <dt>Researcher</dt>
                  <dd><Recipient address={approve.row.researcher} /></dd>
                  <dt>Purpose</dt>
                  <dd><strong>Research</strong> <span className="muted">· not treatment</span></dd>
                  <dt>Study purpose</dt>
                  <dd>{approve.terms.studyPurpose}</dd>
                  <dt>Fields</dt>
                  <dd>{(approve.terms.fields ?? []).map(fieldLabel).join(", ")}</dd>
                  <dt>Record versions</dt>
                  <dd>
                    <ul className="version-ids" aria-label="Record versions to share for research">
                      {approve.terms.versionIds.map((v) => <li key={v} title={v}>{label(v)}</li>)}
                    </ul>
                  </dd>
                  <dt>Valid until</dt>
                  <dd>{formatEpoch(approve.row.expiresAt)} (chain time, when the request ends)</dd>
                  <dt>Fee</dt>
                  <dd>{approve.row.fee.toString()} test credits <span className="muted">(no monetary value)</span></dd>
                </dl>
                {(() => {
                  const nv = versionsWithoutFields(approve.terms.versionIds, approve.terms.fields ?? [], typeOf);
                  return nv.length > 0 ? (
                    <p className="notice notice-warn" data-field-warning="dialog">
                      {nv.map(label).join(", ")} cannot hold {(approve.terms.fields ?? []).map(fieldLabel).join(" or ")}: the export would carry no value for{" "}
                      {nv.length === 1 ? "it" : "them"}, and the fee would still be paid.
                    </p>
                  ) : null;
                })()}
                <ul className="fact-list small">
                  <li>The versions and fields are exactly those the researcher funded; they cannot be changed here. To share less, refuse.</li>
                  <li>Your names and identifiers are never part of a research export.</li>
                </ul>
                {signBlock && <p className="notice notice-warn" role="status">{signBlock}</p>}
                <TxProgress state={tx} />
                <div className="wizard-actions">
                  <button type="button" className="btn btn-outline" onClick={() => setApprove(null)} disabled={busy}>Cancel</button>
                  <button type="button" className="btn" onClick={() => void confirmApprove()} disabled={busy || signBlock !== null}>
                    {busy ? "Waiting…" : tx.phase === "idle" ? "Approve in MetaMask" : "Try again"}
                  </button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}

      {target && (
        <Modal title="Refuse research request" showTitle locked={busy} onClose={() => setTarget(null)}>
          <div className="wizard">
            <h3>Refuse this research request?</h3>
            <ul className="fact-list">
              <li>The researcher's {target.fee.toString()} test credits are returned to them on the chain.</li>
              <li>Nothing is released. This does not affect any treatment permission.</li>
              <li>This cannot be undone. The researcher would have to send a new request.</li>
            </ul>
            {signBlock && (
              <p className="notice notice-warn" role="status">
                {signBlock}
              </p>
            )}
            <TxProgress state={tx} />
            <div className="wizard-actions">
              <button type="button" className="btn btn-outline" onClick={() => setTarget(null)} disabled={busy}>
                Keep request
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void confirmRefuse()}
                disabled={busy || signBlock !== null}
              >
                {busy ? "Waiting…" : tx.phase === "idle" ? "Refuse in MetaMask" : "Try again"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
