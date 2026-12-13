import { useState } from "react";
import { checkSettlement, displayedSettlement, fieldLabel, renderExportValue, type ExportFailure, type ExportResult, type Settlement } from "../api/research";
import { shortHex } from "./format";
import { AccessDenied, EmptyState, ServiceUnavailable } from "./StatusMessage";

export type AnchorCheck = "checking" | "match" | "mismatch" | "missing" | "behind" | "unreadable";

const SETTLEMENT: Record<Settlement, { label: string; cls: string; text: string }> = {
  pending: { label: "Payment pending", cls: "badge-warn", text: "The gateway pays the patient after the export was delivered completely. This page reads the chain and updates as soon as the payment is recorded there." },
  settled: { label: "Paid to the patient", cls: "badge-ok", text: "The fee was paid to the patient on the chain, once." },
  withheld: { label: "Payment withheld", cls: "badge-bad", text: "Delivery was not confirmed, so nothing was paid. The fee stays in escrow and can be refunded after the request ends." },
  failed: { label: "Payment failed", cls: "badge-bad", text: "The payment transaction failed. Checking again never pays twice." },
  uncertain: { label: "Payment outcome unknown", cls: "badge-warn", text: "The outcome is not known yet. Checking again reads the chain first and never pays twice." },
};

const ANCHOR: Record<AnchorCheck, string> = {
  checking: "Checking the chain…",
  match: "Verified: the chain holds this release with the same receipt commitment.",
  mismatch: "Mismatch: the chain holds a different commitment for this release. Do not rely on this export.",
  missing: "Not found on the chain: no release with this id was recorded.",
  behind: "Not confirmed on the chain yet: the chain has not reached the block the gateway names. Nothing is claimed.",
  unreadable: "The chain could not be read, so nothing is claimed.",
};

/**
 * One research export as the gateway returned it: approved fields only, with its anchor and settlement (S9, S10).
 * `paidOnChain`: whether the page's chain data already holds the settlement of this release. "Paid" is shown
 * only from that, so the panel never says "Paid" while the request list, the counters and the history (read
 * from the same chain data) still say otherwise. A gateway answer "settled" asks the page to read the chain
 * (`onGatewaySettled`) and shows "pending" until it has.
 */
export function ResearchExportView({ result, anchor, paidOnChain, onGatewaySettled }: {
  result: ExportResult;
  anchor: AnchorCheck;
  paidOnChain?: boolean;
  onGatewaySettled?: () => void;
}) {
  const [settlement, setSettlement] = useState<{ state: Settlement; tx: string | null }>({ state: result.settlement, tx: null });
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const shown: Settlement = displayedSettlement(settlement.state, paidOnChain);
  const s = SETTLEMENT[shown];

  async function check() {
    setChecking(true);
    setCheckError(null);
    try {
      const r = await checkSettlement(result.releaseId);
      setSettlement({ state: r.settlement, tx: r.transactionHash });
      if (r.settlement === "settled") onGatewaySettled?.();
    } catch {
      setCheckError("The settlement could not be checked. Nothing was sent; try again.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <section className="panel" aria-labelledby="ex-heading" data-release-id={result.releaseId.toLowerCase()} data-settlement={shown} data-anchor={anchor}>
      <header className="panel-head">
        <div className="row">
          <h2 id="ex-heading">Export</h2>
          <span className={`badge ${s.cls}`}>{s.label}</span>
        </div>
        <p className="small muted">
          Study purpose: {result.studyPurpose}. Fields: {result.fields.map(fieldLabel).join(", ")}. Names, identifiers, notes and
          references are removed by the gateway.
        </p>
      </header>
      {result.records.length === 0 ? (
        <EmptyState title="No records in this export" detail="The approved versions hold none of the requested fields." />
      ) : (
        <div className="fit-wrap">
          <table className="table table-stack fit-table export-table">
            <caption className="sr-only">Exported records</caption>
            <thead>
              <tr>
                <th scope="col">Version</th>
                <th scope="col">Type</th>
                {result.fields.map((f) => <th key={f} scope="col">{fieldLabel(f)}</th>)}
              </tr>
            </thead>
            <tbody>
              {result.records.map((r, i) => (
                <tr key={`${String(r.version)}-${i}`}>
                  <td data-label="Version" className="mono" title={String(r.version)}>{shortHex(String(r.version), 8, 6)}</td>
                  <td data-label="Type">{String(r.resourceType ?? "")}</td>
                  {result.fields.map((f) => <td key={f} data-label={fieldLabel(f)}>{renderExportValue(r[f]) || <span className="muted">—</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="notice notice-info" role="status">{s.text}</p>
      {checkError && <p className="notice notice-error" role="alert">{checkError}</p>}
      {shown !== "settled" && (
        <div className="row-gap">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void check()} disabled={checking}>
            {checking ? "Checking…" : "Check payment"}
          </button>
        </div>
      )}
      <details className="tech">
        <summary>Receipt and chain check</summary>
        <dl className="kv small">
          <dt>Release ID</dt>
          <dd className="mono" title={result.releaseId}>{shortHex(result.releaseId, 12, 10)}</dd>
          <dt>Receipt commitment</dt>
          <dd className="mono" title={result.receipt.receiptCommitment}>{shortHex(result.receipt.receiptCommitment, 12, 10)}</dd>
          <dt>Anchored in block</dt>
          <dd className="num">{result.receipt.anchorBlock}</dd>
          <dt>Chain check</dt>
          <dd>{ANCHOR[anchor]}</dd>
          {settlement.tx && (
            <>
              <dt>Payment transaction</dt>
              <dd className="mono" title={settlement.tx}>{shortHex(settlement.tx, 10, 8)}</dd>
            </>
          )}
        </dl>
      </details>
    </section>
  );
}

const FAILURE: Record<ExportFailure, { title: string; detail: string }> = {
  denied: { title: "Export refused", detail: "The gateway refused the export: the patient's Research permission is missing, revoked or expired, the request is no longer open (an export happens only once), or the terms differ. Nothing was released or paid." },
  integrity: { title: "Integrity check failed", detail: "Stored data failed an integrity check at the gateway. Nothing was released and nothing was paid." },
  invalid: { title: "Export request not accepted", detail: "The gateway did not accept the export request. Nothing was released." },
  "signed-out": { title: "Signed out", detail: "Your gateway session ended. Sign in again, then export." },
  unavailable: { title: "", detail: "The gateway could not complete the export. Nothing was paid; try again." },
};

export function ResearchExportFailure({ kind, onRetry }: { kind: ExportFailure; onRetry: () => void }) {
  const f = FAILURE[kind];
  return (
    <div data-export-failure={kind}>
      {kind === "unavailable" ? <ServiceUnavailable detail={f.detail} onRetry={onRetry} /> : <AccessDenied title={f.title} detail={f.detail} />}
    </div>
  );
}
