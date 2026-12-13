import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { USE_MOCK } from "../../api/records";
import { loadAccessRequests, type AccessRequestItem } from "../../api/requests";
import {
  checkSettlement, classifyExportFailure, clearTermsDraft, loadTermsDraft, researchStage, runExport, sendTerms, termsErrorMessage,
  type ExportFailure, type ExportResult, type ResearchStage,
} from "../../api/research";
import { listGrantsReceived, type GrantRow } from "../../chain/grants";
import { checkAnchor, listReleasesTo, readHeadAtLeast, type OnChainRelease } from "../../chain/releases";
import { ResearchExportFailure, ResearchExportView, type AnchorCheck } from "../../components/ResearchExport";
import { useWorkspace } from "../../app/workspace";
import { timeLeft } from "../../chain/grantView";
import { findSettlementBlock, loadResearcherLedger, refundExpired, type ResearchRequestRow } from "../../chain/research";
import { canRefund, summarizeLedger } from "../../chain/researchView";
import { CHAIN_MOVED_EVENT, TX_CONFIRMED_EVENT, type TxState } from "../../chain/transactions";
import { SourceChip, StatCard } from "../../components/DataCards";
import { formatEpoch, shortHex } from "../../components/format";
import { CreditBar } from "../../components/Charts";
import { InfoTip } from "../../components/InfoTip";
import { Modal } from "../../components/Modal";
import { PageHeader } from "../../components/PageHeader";
import { Recipient } from "../../components/Recipient";
import { AccessDenied, EmptyState, Loading, ServiceUnavailable } from "../../components/StatusMessage";
import { TxProgress } from "../../components/TxProgress";
import { GrantStatus, Purpose, RequestStatus, type Address, type Bytes32, type UnixSeconds } from "../../types/models";
import { NETWORK_NAME } from "../../wallet/wallet";

type Filter = "all" | "waiting" | "expired" | "settled" | "returned";

const FILTERS: { id: Filter; label: string; statuses: RequestStatus[] }[] = [
  { id: "all", label: "All", statuses: [] },
  { id: "waiting", label: "Waiting", statuses: [RequestStatus.Funded] },
  { id: "expired", label: "Expired", statuses: [RequestStatus.Expired] },
  { id: "settled", label: "Settled", statuses: [RequestStatus.Settled] },
  { id: "returned", label: "Returned", statuses: [RequestStatus.Refused, RequestStatus.Refunded] },
];

const STATUS: Record<number, { label: string; className: string }> = {
  [RequestStatus.Funded]: { label: "Waiting for the patient", className: "badge-warn" },
  [RequestStatus.Expired]: { label: "Expired, refund due", className: "badge-bad" },
  [RequestStatus.Settled]: { label: "Settled", className: "badge-ok" },
  [RequestStatus.Refused]: { label: "Refused by the patient", className: "badge-neutral" },
  [RequestStatus.Refunded]: { label: "Refunded", className: "badge-neutral" },
};

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; rows: ResearchRequestRow[]; balance: bigint; chainTime: UnixSeconds; gw: AccessRequestItem[] | null; grants: GrantRow[]; releases: OnChainRelease[] }
  | { kind: "unavailable" };

type ExportState =
  | { phase: "idle" }
  | { phase: "running"; requestId: Bytes32 }
  | { phase: "done"; result: ExportResult; anchor: AnchorCheck }
  | { phase: "failed"; requestId: Bytes32; grantId: Bytes32; kind: ExportFailure };

/** Where the request stands, and the next step, in one line each. */
const STAGE_TEXT: Record<Exclude<ResearchStage, "closed">, string> = {
  "needs-terms": "Next: send the terms so the patient can review the request.",
  "awaiting-approval": "Next: nothing for you to do until the patient decides.",
  "ready-to-export": "Next: export the approved records once.",
  exported: "Next: the payment settles on the chain once the export was delivered.",
};

/** The badge of a funded request once the gateway's stage is known: what is true now, not only the chain status. */
const STAGE_BADGE: Record<Exclude<ResearchStage, "closed">, { label: string; className: string }> = {
  "needs-terms": { label: "Terms not sent", className: "badge-warn" },
  "awaiting-approval": { label: "Waiting for the patient", className: "badge-warn" },
  "ready-to-export": { label: "Approved", className: "badge-active" },
  exported: { label: "Exported", className: "badge-active" },
};

const credits = (n: bigint) => `${n.toString()} test credit${n === 1n ? "" : "s"}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** How long the page follows the chain for a settlement the gateway sends after the export response. */
const FOLLOW_SETTLEMENT_MS = 30_000;

/** R1: the researcher's funded requests and test-credit ledger, read from ResearchSettlement. */
export function ResearcherRequestsPage() {
  const { live, account, base } = useWorkspace();
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [filter, setFilter] = useState<Filter>("all");
  const [target, setTarget] = useState<ResearchRequestRow | null>(null);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [notice, setNotice] = useState<string | null>(null);
  const [exp, setExp] = useState<ExportState>({ phase: "idle" });
  const [termsBusy, setTermsBusy] = useState<Bytes32 | null>(null);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [payCheck, setPayCheck] = useState<{ releaseId: Bytes32; text: string } | null>(null);
  /**
   * The newest block the gateway has named to this page (an export's anchor, a settlement). Every read is
   * made at least at this block: the wallet's "latest" can still be older (MetaMask polls and caches per block),
   * which showed "Paid" in the export panel next to a list, counters and history from before the export (CC-13).
   */
  const floor = useRef(0);
  /** Only the newest load may update the page: an older, slower one never replaces a newer result. */
  const loadSeq = useRef(0);
  /** Bumped to stop following a settlement (another account, leaving the page). */
  const follow = useRef(0);

  const refresh = useCallback(async (me: Address) => {
    const run = ++loadSeq.current;
    setLoad((l) => (l.kind === "ready" ? l : { kind: "loading" }));
    try {
      const at = await readHeadAtLeast(floor.current);
      const [data, gw, grants, releases] = await Promise.all([
        loadResearcherLedger(me, at),
        // The gateway is read separately: when it is down the chain ledger still shows, without the terms.
        USE_MOCK ? Promise.resolve(null) : loadAccessRequests().catch(() => null),
        listGrantsReceived(me, at).then((g) => g.rows.filter((r) => r.grant.purpose === Purpose.Research)),
        listReleasesTo(me, at).then((r) => r.filter((x) => x.purpose === Purpose.Research)),
      ]);
      if (run !== loadSeq.current) return;
      setLoad({ kind: "ready", ...data, gw: gw ? gw.filter((r) => r.kind === "research") : null, grants, releases });
    } catch {
      if (run === loadSeq.current) setLoad({ kind: "unavailable" });
    }
  }, []);

  /** Raises the read floor to `block`, re-reads the page and tells the header the chain moved there. */
  const advanceTo = useCallback(async (me: Address, block: number) => {
    floor.current = Math.max(floor.current, block);
    await refresh(me);
    window.dispatchEvent(new CustomEvent(CHAIN_MOVED_EVENT, { detail: { blockNumber: floor.current } }));
  }, [refresh]);

  /**
   * The gateway settles a research release after the export response (decision K4), in a transaction of its
   * own, so no wallet confirmation tells the page. Follow the chain, read-only, until the ResearchSettled event
   * of this release appears, then re-read everything at that block. Nothing here can pay: "Check payment"
   * stays the only call to the gateway's safe settlement retry.
   */
  const followSettlement = useCallback(async (me: Address, releaseId: Bytes32, fromBlock: number) => {
    const token = ++follow.current;
    const deadline = Date.now() + FOLLOW_SETTLEMENT_MS;
    while (token === follow.current && Date.now() < deadline) {
      const block = await findSettlementBlock(releaseId, fromBlock).catch(() => null);
      if (token !== follow.current) return;
      if (block !== null) {
        await advanceTo(me, block);
        return;
      }
      await sleep(1000);
    }
  }, [advanceTo]);

  useEffect(() => {
    if (!live || !account) return;
    floor.current = 0;
    void refresh(account);
    const onTx = () => void refresh(account);
    window.addEventListener(TX_CONFIRMED_EVENT, onTx);
    return () => {
      window.removeEventListener(TX_CONFIRMED_EVENT, onTx);
      loadSeq.current += 1; // a load still running for an earlier account is ignored
      follow.current += 1;
    };
  }, [live, account, refresh]);

  const view = useMemo(() => {
    if (load.kind !== "ready") return null;
    const f = FILTERS.find((x) => x.id === filter)!;
    const shown = f.statuses.length === 0 ? load.rows : load.rows.filter((r) => f.statuses.includes(r.status));
    const count = (id: Filter) => {
      const st = FILTERS.find((x) => x.id === id)!.statuses;
      return st.length === 0 ? load.rows.length : load.rows.filter((r) => st.includes(r.status)).length;
    };
    return { ledger: summarizeLedger(load.rows), shown, count };
  }, [load, filter]);

  const busy = tx.phase === "awaiting-signature" || tx.phase === "pending";

  /** The patient's Research grants matching this request's commitment, and an export release under one of them. */
  function factsFor(r: ResearchRequestRow) {
    if (load.kind !== "ready") return { stage: "closed" as ResearchStage, grant: null, release: null, terms: null };
    const sameScope = load.grants.filter((g) => g.grant.owner.toLowerCase() === r.patient.toLowerCase() && g.grant.scopeCommitment.toLowerCase() === r.scopeCommitment.toLowerCase());
    const grant = sameScope.find((g) => g.status === GrantStatus.Active) ?? null;
    const ids = new Set(sameScope.map((g) => g.grant.grantId.toLowerCase()));
    const release = load.releases.find((x) => ids.has(x.grantId.toLowerCase()) && x.recordedAt >= r.fundedAt) ?? null;
    const terms = load.gw?.find((t) => t.requestId.toLowerCase() === r.requestId.toLowerCase() && t.studyPurpose) ?? null;
    const stage = researchStage({ funded: r.status === RequestStatus.Funded, hasTerms: !!terms, activeResearchGrant: !!grant, exportRelease: !!release });
    return { stage, grant, release, terms };
  }

  async function resendTerms(r: ResearchRequestRow) {
    if (!account) return;
    const d = loadTermsDraft(account, r.requestId);
    if (!d) return;
    setTermsBusy(r.requestId);
    setTermsError(null);
    try {
      await sendTerms(r.requestId, d.studyPurpose, d.fields, d.versionIds);
      clearTermsDraft(account, r.requestId);
      setNotice("Terms sent. The patient can now review and approve the request.");
      await refresh(account);
    } catch (e) {
      setTermsError(termsErrorMessage(e));
    } finally {
      setTermsBusy(null);
    }
  }

  /** Safe settlement retry (TC-ERR-002): the gateway reads the chain first and never pays twice. */
  async function checkPayment(releaseId: Bytes32, anchorBlock: number) {
    setPayCheck({ releaseId, text: "Checking…" });
    try {
      const r = await checkSettlement(releaseId);
      setPayCheck({ releaseId, text: r.settlement === "settled" ? "Paid to the patient, once." : `Settlement: ${r.settlement}. Nothing was paid twice.` });
      if (account && r.settlement === "settled") await followSettlement(account, releaseId, anchorBlock);
      else if (account) await refresh(account);
    } catch {
      setPayCheck({ releaseId, text: "The gateway refused or could not check the payment (for example, the delivery was not confirmed). Nothing was paid." });
    }
  }

  async function exportNow(requestId: Bytes32, grantId: Bytes32) {
    setNotice(null);
    setExp({ phase: "running", requestId });
    let result: ExportResult;
    try {
      result = await runExport(requestId, grantId);
    } catch (e) {
      setExp({ phase: "failed", requestId, grantId, kind: classifyExportFailure(e) });
      return;
    }
    setExp({ phase: "done", result, anchor: "checking" });
    // Read at the block the gateway names: the wallet's own "latest" may still be one block behind.
    const anchor: AnchorCheck = await checkAnchor({ releaseId: result.releaseId, receiptCommitment: result.receipt.receiptCommitment, anchorBlock: result.receipt.anchorBlock });
    setExp((x) => (x.phase === "done" && x.result.releaseId === result.releaseId ? { phase: "done", result, anchor } : x));
    if (!account) return;
    // The list, counters and history are read at least at the anchor block, then the settlement is followed.
    if (anchor === "match") await advanceTo(account, result.receipt.anchorBlock);
    else await refresh(account);
    void followSettlement(account, result.releaseId, result.receipt.anchorBlock);
  }

  async function confirmRefund() {
    if (!target || !account) return;
    const result = await refundExpired(target.requestId, account, setTx);
    if (result.phase === "confirmed") {
      setNotice(`${credits(target.fee)} returned to your balance.`);
      setTarget(null);
      await refresh(account);
    }
  }

  const header = (
    <PageHeader
      sources={USE_MOCK ? ["chain", "gateway"] : ["chain", "gateway-live"]}
      title="Research requests"
      description="Requests you funded with test credits, read from the chain. Test credits have no monetary value."
      actions={
        <>
          {live && account && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh(account)} disabled={load.kind === "loading"}>
              Refresh
            </button>
          )}
          <Link className="btn btn-sm" to={`${base}/new`}>New request</Link>
        </>
      }
    />
  );

  if (!live || !account) {
    return (
      <>
        {header}
        <AccessDenied title="Wrong network" detail={`Switch MetaMask to ${NETWORK_NAME} to see your research requests.`} />
      </>
    );
  }

  const loading = load.kind === "loading";
  const L = view?.ledger;
  return (
    <>
      {header}

      <div className="stat-grid">
        <StatCard icon="key" label="Available balance" value={load.kind === "ready" ? load.balance.toString() : 0} hint="Test credits you can use for new requests. No real money." source="chain" loading={loading} />
        <StatCard
          icon="lock"
          label="Held in escrow"
          value={L ? (L.waiting.credits + L.refundable.credits).toString() : 0}
          hint={L ? `Locked for ${L.waiting.count} open and ${L.refundable.count} expired request${L.waiting.count + L.refundable.count === 1 ? "" : "s"}; paid out or returned later.` : "Locked for open or expired requests."}
          source="chain"
          loading={loading}
        />
        <StatCard icon="check" label="Paid to patients" value={L ? L.settled.credits.toString() : 0} hint={L ? `Paid for ${L.settled.count} exported release${L.settled.count === 1 ? "" : "s"}; final.` : "Paid for exported releases; final."} source="chain" loading={loading} />
        <StatCard icon="activity" label="Returned to you" value={L ? L.returned.credits.toString() : 0} hint={L ? `Back in your balance from ${L.returned.count} refused or refunded request${L.returned.count === 1 ? "" : "s"}.` : "Back in your balance from refused or refunded requests."} source="chain" loading={loading} />
      </div>

      {load.kind === "ready" && L && (
        <section className="panel" aria-labelledby="cr-heading">
          <header className="viz-head">
            <h2 id="cr-heading">Where your test credits are</h2>
            <span className="small muted">Read from the chain. Test credits only: no real money is involved.</span>
          </header>
          <CreditBar available={load.balance} escrow={L.waiting.credits + L.refundable.credits} paid={L.settled.credits} />
        </section>
      )}

      {notice && <p className="notice notice-ok" role="status">{notice}</p>}
      {L && L.refundable.count > 0 && (
        <p className="notice notice-warn" role="status">
          {L.refundable.count} expired request{L.refundable.count === 1 ? "" : "s"} still hold{L.refundable.count === 1 ? "s" : ""}{" "}
          {credits(L.refundable.credits)}. Use Refund in the table to return them to your balance.
        </p>
      )}

      <section className="panel" aria-labelledby="rr-heading">
        <header className="panel-head">
          <div className="row">
            <h2 id="rr-heading">Requests</h2>
            <span className="row-tools">
              <InfoTip align="end">
                <p>The chain stores the patient, the fee, the expiry and a commitment to the requested record versions.</p>
                <p>The study purpose, the requested fields and the export itself are handled by the gateway. The export happens once; the patient is paid after it was delivered.</p>
              </InfoTip>
              <SourceChip source="chain" />
            </span>
          </div>
          {load.kind === "ready" && load.rows.length > 0 && (
            <div className="filters" role="group" aria-label="Show requests">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" className={filter === f.id ? "is-on" : ""} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                  {f.label} <span className="count num">{view!.count(f.id)}</span>
                </button>
              ))}
            </div>
          )}
        </header>

        {load.kind === "ready" && !USE_MOCK && load.gw === null && (
          <p className="notice notice-warn" role="status">The gateway could not be reached, so terms and exports are not shown. The chain ledger below is complete.</p>
        )}
        {termsError && <p className="notice notice-error" role="alert">{termsError}</p>}
        {load.kind === "loading" && <Loading label="Reading your research requests from the chain…" />}
        {load.kind === "unavailable" && (
          <ServiceUnavailable
            detail="Your research requests could not be read from the chain. Check that Anvil is running and the contracts are deployed."
            onRetry={() => void refresh(account)}
          />
        )}
        {load.kind === "ready" && load.rows.length === 0 && (
          <EmptyState title="You have not funded a research request yet" detail="This is not an error. Create one under New request; it appears here once the chain confirms it." />
        )}
        {load.kind === "ready" && load.rows.length > 0 && view!.shown.length === 0 && (
          <EmptyState title="No requests with this status" detail="Choose another filter to see the rest." />
        )}
        {load.kind === "ready" && view!.shown.length > 0 && (
          <div className="table-wrap fit-wrap">
            <table className="table table-stack fit-table rr-table">
              <caption className="sr-only">Your research requests</caption>
              <thead>
                <tr>
                  <th scope="col">Patient</th>
                  <th scope="col" className="num">Fee</th>
                  <th scope="col">Funded</th>
                  <th scope="col">Ends</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {view!.shown.map((r) => {
                  const st = STATUS[r.status] ?? { label: "Unknown", className: "badge-neutral" };
                  const facts = factsFor(r);
                  // The gateway has answered this page's export of this request: it happens once, so never offer
                  // Export again, even before the chain data on the page includes the anchored release.
                  const exportedHere = exp.phase === "done" && exp.result.requestId.toLowerCase() === r.requestId.toLowerCase();
                  const f = exportedHere && facts.stage === "ready-to-export" ? { ...facts, stage: "exported" as ResearchStage } : facts;
                  const stageText = f.stage !== "closed" && !USE_MOCK && load.gw !== null ? STAGE_TEXT[f.stage] : null;
                  const badge = stageText && f.stage !== "closed" ? STAGE_BADGE[f.stage] : st;
                  return (
                    <tr key={r.requestId} className="rr-row" data-request-id={r.requestId.toLowerCase()} data-stage={f.stage}>
                      <td data-label="Patient">
                        <span className="cell-stack">
                          <Recipient address={r.patient} />
                          <span className="mono small muted" title={r.requestId}>Request {shortHex(r.requestId, 8, 6)}</span>
                        </span>
                      </td>
                      <td data-label="Fee" className="num">{credits(r.fee)}</td>
                      <td data-label="Funded">{formatEpoch(r.fundedAt)}</td>
                      <td data-label="Ends">
                        {r.status === RequestStatus.Settled ? (
                          <span>Settled {formatEpoch(r.settledAt)}</span>
                        ) : (
                          <span className="cell-stack">
                            <span>{formatEpoch(r.expiresAt)}</span>
                            {r.status === RequestStatus.Funded && <span className="small muted">{timeLeft(r.expiresAt, load.chainTime)}</span>}
                          </span>
                        )}
                      </td>
                      <td data-label="Status">
                        <span className="cell-stack status-cell">
                          <span className={`badge status-badge ${badge.className}`}>{badge.label}</span>
                          {stageText && <span className="small muted">{stageText}</span>}
                        </span>
                      </td>
                      <td data-label="Action">
                        {stageText && f.stage === "needs-terms" ? (
                          account && loadTermsDraft(account, r.requestId) ? (
                            <button type="button" className="btn btn-sm" disabled={termsBusy !== null} onClick={() => void resendTerms(r)}>
                              {termsBusy === r.requestId ? "Sending…" : "Send terms again"}
                            </button>
                          ) : (
                            <span className="small muted">The terms are not held in this tab (they are kept only until sign-out, in the tab that funded the request). The request can be refunded after it expires.</span>
                          )
                        ) : stageText && f.stage === "ready-to-export" && f.grant ? (
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={exp.phase === "running"}
                            onClick={() => void exportNow(r.requestId, f.grant!.grant.grantId)}
                          >
                            {exp.phase === "running" && exp.requestId === r.requestId ? "Exporting…" : "Export"}
                          </button>
                        ) : stageText && f.stage === "exported" ? (
                          <span className="small muted">Exported once; see payment state below</span>
                        ) : canRefund(r.status) ? (
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setTx({ phase: "idle" }); setNotice(null); setTarget(r); }}>
                            Refund
                          </button>
                        ) : r.status === RequestStatus.Settled ? (
                          <span className="small muted">{USE_MOCK ? "Export needs the gateway" : "Exported and paid"}</span>
                        ) : r.status === RequestStatus.Funded ? (
                          <span className="small muted">No action needed</span>
                        ) : (
                          <span className="small muted">Fee returned</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {exp.phase === "running" && <Loading label="The gateway is preparing the export…" />}
      {exp.phase === "failed" && <ResearchExportFailure kind={exp.kind} onRetry={() => void exportNow(exp.requestId, exp.grantId)} />}
      {exp.phase === "done" && (
        <ResearchExportView
          key={exp.result.releaseId}
          result={exp.result}
          anchor={exp.anchor}
          paidOnChain={load.kind === "ready" && load.rows.some((r) => r.settledReleaseId.toLowerCase() === exp.result.releaseId.toLowerCase())}
          onGatewaySettled={() => { if (account) void followSettlement(account, exp.result.releaseId, exp.result.receipt.anchorBlock); }}
        />
      )}

      <section className="panel" aria-labelledby="exp-heading">
        <header className="panel-head">
          <div className="row">
            <h2 id="exp-heading">Exports anchored on the chain</h2>
            <SourceChip source="chain" />
          </div>
          <p className="small muted">
            Each export the gateway released to you, as recorded on the chain. The gateway does not keep a copy to show again:
            the records are shown once, right after the export.
          </p>
          {USE_MOCK && (
            <p className="notice notice-info" data-exports="no-gateway">
              This synthetic setup has no gateway, so no export can be run or shown here. Releases below are read from the chain only.
            </p>
          )}
        </header>
        {load.kind === "ready" && load.releases.length === 0 && (
          <EmptyState title="No exports yet" detail="An export appears here once the patient approved and you exported. This is not an error." />
        )}
        {load.kind === "ready" && load.releases.length > 0 && (
          <ul className="item-list">
            {load.releases.map((x) => {
              const settled = load.rows.find((r) => r.settledReleaseId.toLowerCase() === x.releaseId.toLowerCase());
              return (
                <li key={x.releaseId} className="item" data-release-id={x.releaseId.toLowerCase()} data-paid={settled ? "yes" : "no"}>
                  <div className="row item-head">
                    <strong className="mono" title={x.releaseId}>Release {shortHex(x.releaseId, 8, 6)}</strong>
                    <span className={`badge ${settled ? "badge-ok" : "badge-warn"}`}>{settled ? "Paid to the patient" : "Not paid on the chain"}</span>
                  </div>
                  <dl className="kv small">
                    <dt>Recorded</dt>
                    <dd>{formatEpoch(x.recordedAt)} (chain time)</dd>
                    <dt>Receipt commitment</dt>
                    <dd className="mono" title={x.receiptCommitment}>{shortHex(x.receiptCommitment, 12, 10)}</dd>
                    <dt>Transaction</dt>
                    <dd className="mono" title={x.txHash}>{shortHex(x.txHash, 10, 8)}</dd>
                  </dl>
                  {!settled && !USE_MOCK && (
                    <div className="item-actions">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => void checkPayment(x.releaseId, x.blockNumber)} disabled={payCheck?.text === "Checking…"}>
                        Check payment
                      </button>
                    </div>
                  )}
                  {payCheck?.releaseId === x.releaseId && <p className="small" role="status">{payCheck.text}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {target && (
        <Modal title="Refund an expired request" locked={busy} onClose={() => setTarget(null)}>
          <div className="wizard">
            <h3>Return {credits(target.fee)} to your balance?</h3>
            <ul className="fact-list">
              <li><strong>Why it is possible:</strong> the request expired on {formatEpoch(target.expiresAt)} (chain time) without being settled or refused.</li>
              <li><strong>What happens:</strong> the request is closed for good and the fee leaves escrow. The patient is not paid.</li>
              <li><strong>Cost:</strong> one transaction on the local chain; the fee is test credits with no monetary value.</li>
            </ul>
            <TxProgress state={tx} />
            <div className="wizard-actions">
              <button type="button" className="btn btn-outline" onClick={() => setTarget(null)} disabled={busy}>Cancel</button>
              <button type="button" className="btn" onClick={() => void confirmRefund()} disabled={busy}>
                {busy ? "Waiting…" : tx.phase === "idle" ? "Refund in MetaMask" : "Try again"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
