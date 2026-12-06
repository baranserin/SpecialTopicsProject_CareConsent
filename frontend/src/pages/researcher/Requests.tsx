import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GATEWAY_GAP } from "../../api/records";
import { useWorkspace } from "../../app/workspace";
import { timeLeft } from "../../chain/grantView";
import { loadResearcherLedger, refundExpired, type ResearchRequestRow } from "../../chain/research";
import { canRefund, summarizeLedger } from "../../chain/researchView";
import { TX_CONFIRMED_EVENT, type TxState } from "../../chain/transactions";
import { SourceChip, StatCard } from "../../components/DataCards";
import { formatEpoch, shortHex } from "../../components/format";
import { CreditBar } from "../../components/Charts";
import { InfoTip } from "../../components/InfoTip";
import { Modal } from "../../components/Modal";
import { PageHeader } from "../../components/PageHeader";
import { Recipient } from "../../components/Recipient";
import { AccessDenied, EmptyState, Loading, ServiceUnavailable } from "../../components/StatusMessage";
import { TxProgress } from "../../components/TxProgress";
import { RequestStatus, type Address, type UnixSeconds } from "../../types/models";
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
  | { kind: "ready"; rows: ResearchRequestRow[]; balance: bigint; chainTime: UnixSeconds }
  | { kind: "unavailable" };

const credits = (n: bigint) => `${n.toString()} test credit${n === 1n ? "" : "s"}`;

/** R1: the researcher's funded requests and test-credit ledger, read from ResearchSettlement. */
export function ResearcherRequestsPage() {
  const { live, account, base } = useWorkspace();
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [filter, setFilter] = useState<Filter>("all");
  const [target, setTarget] = useState<ResearchRequestRow | null>(null);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async (me: Address) => {
    setLoad((l) => (l.kind === "ready" ? l : { kind: "loading" }));
    try {
      const data = await loadResearcherLedger(me);
      setLoad({ kind: "ready", ...data });
    } catch {
      setLoad({ kind: "unavailable" });
    }
  }, []);

  useEffect(() => {
    if (!live || !account) return;
    void refresh(account);
    const onTx = () => void refresh(account);
    window.addEventListener(TX_CONFIRMED_EVENT, onTx);
    return () => window.removeEventListener(TX_CONFIRMED_EVENT, onTx);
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
      sources={["chain", "gateway"]}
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
        <StatCard icon="key" label="Available balance" value={load.kind === "ready" ? load.balance.toString() : 0} hint="Test credits you can use for new requests." source="chain" loading={loading} />
        <StatCard
          icon="lock"
          label="Held in escrow"
          value={L ? (L.waiting.credits + L.refundable.credits).toString() : 0}
          hint={L ? `${L.waiting.count} waiting, ${L.refundable.count} expired` : "Waiting or expired requests."}
          source="chain"
          loading={loading}
        />
        <StatCard icon="check" label="Paid to patients" value={L ? L.settled.credits.toString() : 0} hint={L ? `${L.settled.count} settled release${L.settled.count === 1 ? "" : "s"}` : "Settled releases."} source="chain" loading={loading} />
        <StatCard icon="activity" label="Returned to you" value={L ? L.returned.credits.toString() : 0} hint={L ? `${L.returned.count} refused or refunded` : "Refused or refunded."} source="chain" loading={loading} />
      </div>

      {load.kind === "ready" && L && (
        <section className="panel" aria-labelledby="cr-heading">
          <header className="viz-head">
            <h2 id="cr-heading">Where your test credits are</h2>
            <span className="small muted">Read from the chain. Test credits have no monetary value.</span>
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
                <p>The study purpose, the requested fields and the export itself are handled by the gateway, {GATEWAY_GAP}.</p>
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
                  return (
                    <tr key={r.requestId} className="rr-row">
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
                      <td data-label="Status"><span className={`badge ${st.className}`}>{st.label}</span></td>
                      <td data-label="Action">
                        {canRefund(r.status) ? (
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setTx({ phase: "idle" }); setNotice(null); setTarget(r); }}>
                            Refund…
                          </button>
                        ) : r.status === RequestStatus.Settled ? (
                          <span className="small muted">Export needs the gateway</span>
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

      <section className="panel" aria-labelledby="exp-heading">
        <header className="panel-head">
          <div className="row">
            <h2 id="exp-heading">Exports</h2>
            <SourceChip source="gateway" />
          </div>
        </header>
        <p className="notice notice-info">
          Approved exports are delivered by the gateway, {GATEWAY_GAP}, so none are listed. A settled request
          above shows only what the chain recorded: the fee was paid once for one gateway-attested release.
        </p>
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
