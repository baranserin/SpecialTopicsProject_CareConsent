import { useCallback, useEffect, useState } from "react";
import { loadPatientPayments } from "../chain/research";
import type { PaymentSummary } from "../chain/researchView";
import type { Address } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { Recipient } from "./Recipient";
import { EmptyState, Loading, ServiceUnavailable } from "./StatusMessage";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; data: PaymentSummary & { balance: bigint } }
  | { kind: "unavailable" };

const credits = (n: bigint) => `${n.toString()} test credit${n === 1n ? "" : "s"}`;

/**
 * Research fees paid to the patient, read from the chain only: the patient's test-credit balance and
 * every ResearchSettled event that names them. Test credits have no monetary value.
 */
export function ResearchPayments({ patient, live }: { patient: Address; live: boolean }) {
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });

  const refresh = useCallback(async () => {
    if (!live) return;
    setLoad({ kind: "loading" });
    try {
      setLoad({ kind: "ready", data: await loadPatientPayments(patient) });
    } catch {
      setLoad({ kind: "unavailable" });
    }
  }, [live, patient]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <section className="panel" aria-labelledby="payments-heading">
      <header className="panel-head">
        <div className="row">
          <h2 id="payments-heading">
            Research payments <span className="badge badge-research">Research</span>
          </h2>
          {live && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void refresh()}>
              Refresh
            </button>
          )}
        </div>
        <p className="small muted">
          Fees researchers paid you after the gateway confirmed a research release. Read from the chain; each request
          can be paid only once. Fees are <strong>test credits with no monetary value</strong>.
        </p>
      </header>

      {!live && (
        <p className="notice notice-info" role="note">
          Payments are read from the chain. Sign in with MetaMask on the local chain to see them. No example payments are
          shown.
        </p>
      )}
      {live && load.kind === "loading" && <Loading label="Loading payments…" />}
      {live && load.kind === "unavailable" && (
        <ServiceUnavailable
          detail="Payments could not be read from the chain. Check that Anvil is running and the contracts are deployed. This is not an empty history."
          onRetry={() => void refresh()}
        />
      )}
      {live && load.kind === "ready" && (
        <>
          <dl className="kv small">
            <dt>Your balance</dt>
            <dd className="num">{credits(load.data.balance)}</dd>
            <dt>Received from research</dt>
            <dd className="num">
              {credits(load.data.total)} from {load.data.payments.length} settled release
              {load.data.payments.length === 1 ? "" : "s"}
            </dd>
          </dl>
          {load.data.paidMoreThanOnce.length > 0 && (
            <p className="notice notice-error" role="alert">
              The chain shows more than one payment for {load.data.paidMoreThanOnce.length} request
              {load.data.paidMoreThanOnce.length === 1 ? "" : "s"}. This should not happen; report it to the team.
            </p>
          )}
          {load.data.payments.length === 0 ? (
            <EmptyState title="No research payments yet" detail="No research release has been settled for you. This is not an error." />
          ) : (
            <div className="table-wrap fit-wrap">
              <table className="table table-stack fit-table payments-table">
                <caption className="sr-only">Research payments to you</caption>
                <thead>
                  <tr>
                    <th scope="col">Researcher</th>
                    <th scope="col" className="num">Fee</th>
                    <th scope="col">Settled</th>
                    <th scope="col">Release</th>
                  </tr>
                </thead>
                <tbody>
                  {load.data.payments.map((p) => (
                    <tr key={`${p.requestId}-${p.txHash}`}>
                      <td data-label="Researcher">
                        <span className="cell-stack">
                          <Recipient address={p.researcher} />
                          <span className="mono small muted" title={p.requestId}>Request {shortHex(p.requestId, 8, 6)}</span>
                        </span>
                      </td>
                      <td data-label="Fee" className="num">{credits(p.fee)}</td>
                      <td data-label="Settled">{formatEpoch(p.settledAt)}</td>
                      <td data-label="Release">
                        <span className="mono small" title={p.releaseId}>{shortHex(p.releaseId, 8, 6)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
