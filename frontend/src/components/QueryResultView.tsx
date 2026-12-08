import { COLUMN_LABEL, type QueryFailure, type QueryResult } from "../api/clinicalQueries";
import { SourceChip } from "./DataCards";
import { formatEpoch, shortHex } from "./format";
import { AccessDenied, EmptyState, ServiceUnavailable } from "./StatusMessage";

/** Whether the receipt the gateway names is the one anchored on chain for this release. */
export type AnchorCheck = "checking" | "match" | "mismatch" | "missing" | "behind" | "unreadable";

const ISO_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const DAY_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const DATE_COLUMNS = new Set(["periodStart", "periodEnd", "onsetAt", "effectiveAt", "recordedAt"]);

function cell(column: string, value: string | undefined) {
  if (value === undefined) return <span className="muted" title="Not recorded">—</span>;
  if (column === "version") return <span className="mono" title={value}>{shortHex(value, 8, 6)}</span>;
  if (DATE_COLUMNS.has(column)) {
    const t = Date.parse(value);
    return Number.isNaN(t) ? value : <span className="nowrap">{ISO_FMT.format(new Date(t))} UTC</span>;
  }
  return value;
}

function windowText(w: { start: string; end: string }): string {
  const s = Date.parse(w.start);
  const e = Date.parse(w.end);
  if (Number.isNaN(s) || Number.isNaN(e)) return `${w.start} to ${w.end}`;
  return `${DAY_FMT.format(new Date(s))} to ${DAY_FMT.format(new Date(e))} (end not included), UTC, from chain time`;
}

const ANCHOR_TEXT: Record<AnchorCheck, { text: string; cls: string }> = {
  checking: { text: "Checking the receipt on the chain…", cls: "badge-neutral" },
  match: { text: "Receipt matches the chain", cls: "badge-ok" },
  mismatch: { text: "Receipt differs from the chain", cls: "badge-bad" },
  missing: { text: "Receipt not found on the chain", cls: "badge-bad" },
  behind: { text: "Receipt not confirmed on the chain yet", cls: "badge-warn" },
  unreadable: { text: "The chain could not be read", cls: "badge-warn" },
};
const ANCHOR_HELP: Record<AnchorCheck, string> = {
  checking: "",
  match: "The release recorded on the chain carries the same receipt commitment the gateway returned.",
  mismatch: "Do not rely on this answer: the commitment on the chain is not the one the gateway returned.",
  missing: "No release with this id was found on the chain. Do not rely on this answer.",
  behind: "The chain has not reached the block the gateway names yet, so the receipt cannot be compared. Do not rely on this answer until it matches.",
  unreadable: "The answer is shown, but its receipt could not be compared with the chain. Check the chain connection.",
};

/** A successful or empty answer, with its window, provenance and anchored receipt. */
export function QueryResultView({
  result,
  anchor,
  onRunAgain,
  onCheckAgain,
}: {
  result: QueryResult;
  anchor: AnchorCheck;
  onRunAgain: () => void;
  /** Reads the chain again for this same answer (no new query, no new release). */
  onCheckAgain?: () => void;
}) {
  const cols = result.columns;
  const a = ANCHOR_TEXT[anchor];
  return (
    <section className="panel" aria-labelledby="q-result" data-query-code={result.code} data-release-id={result.releaseId.toLowerCase()}>
      <header className="panel-head">
        <div className="result-head">
          <h2 id="q-result" tabIndex={-1}>{result.code === "OK" ? `Result · ${result.rows.length} record${result.rows.length === 1 ? "" : "s"}` : "Result · no matching records"}</h2>
          <SourceChip source="gateway-live" />
          <button type="button" className="btn btn-outline btn-sm" onClick={onRunAgain}>Run again</button>
        </div>
        <p className="check-row">
          <span className={`badge ${a.cls}`} data-anchor={anchor}>{a.text}</span>{" "}
          <span className="small muted">
            {ANCHOR_HELP[anchor]} Recorded in block {result.receipt.anchorBlock}.
          </span>
          {onCheckAgain && (anchor === "behind" || anchor === "unreadable" || anchor === "missing") && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onCheckAgain}>Check again</button>
          )}
        </p>
      </header>
      {result.code === "NO_MATCH" ? (
        <EmptyState
          title="No matching records"
          detail="The permission allowed this question, and none of the record versions in it matched. This is not a denial and not an error."
          icon="records"
        />
      ) : (
        <div className="fit-wrap">
          <table className="table table-stack fit-table query-table">
            <thead>
              <tr>{cols.map((c) => <th key={c} scope="col">{COLUMN_LABEL[c] ?? c}</th>)}</tr>
            </thead>
            <tbody>
              {result.rows.map((r, i) => (
                <tr key={`${r.version ?? ""}-${i}`}>
                  {cols.map((c) => <td key={c} data-label={COLUMN_LABEL[c] ?? c}>{cell(c, r[c])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <dl className="kv small">
        <dt>Interval</dt>
        <dd>{result.window ? windowText(result.window) : "Current status, no interval"}</dd>
        <dt>Records searched</dt>
        <dd>{result.provenance.used.length} record version(s) in this permission, decrypted only for this run</dd>
      </dl>
      <details className="tech">
        <summary>Technical details: receipt and provenance</summary>
        <dl className="tech-grid">
          <dt>Release ID</dt>
          <dd className="hash" title={result.releaseId}>{shortHex(result.releaseId, 12, 10)}</dd>
          <dt>Receipt commitment</dt>
          <dd className="hash" title={result.receipt.receiptCommitment}>{shortHex(result.receipt.receiptCommitment, 12, 10)}</dd>
          <dt>Recorded on chain</dt>
          <dd>Block {result.receipt.anchorBlock} · transaction <span className="hash" title={result.receipt.transactionHash}>{shortHex(result.receipt.transactionHash, 10, 8)}</span></dd>
          <dt>Versions used ({result.provenance.used.length})</dt>
          <dd>
            <ul className="version-ids" aria-label="Decrypted record version ids">
              {result.provenance.used.map((v) => <li key={v} className="hash" title={v}>{shortHex(v, 10, 8)}</li>)}
            </ul>
          </dd>
        </dl>
      </details>
      <p className="small muted">
        This run was recorded on the chain as a release the patient can see in their history
        {result.code === "NO_MATCH" ? ", even though nothing matched (the project has not yet decided whether empty answers need a receipt)" : ""}.
        Running the question again creates a new release.
      </p>
    </section>
  );
}

/** A run that gave no result: each reason has its own wording, and none shows clinical data. */
export function QueryFailureView({ failure, onRetry }: { failure: QueryFailure; onRetry: () => void }) {
  switch (failure.kind) {
    case "revoked":
      return <AccessDenied tone="ended" title="Permission revoked" detail={`The patient revoked this permission on ${formatEpoch(failure.at)} (chain time). The gateway refused the question and released nothing.`} />;
    case "expired":
      return <AccessDenied tone="ended" title="Permission expired" detail={`This permission ended on ${formatEpoch(failure.at)} (chain time). The gateway refused the question and released nothing. Ask the patient to share again.`} />;
    case "denied":
      return <AccessDenied title="Access denied" detail="The gateway refused this question for this permission: it does not cover this patient, purpose or recipient, or its list of versions is not registered with the gateway. Nothing was released." />;
    case "integrity":
      return <AccessDenied title="Integrity check failed" detail="A stored record version failed its integrity check, so the gateway released nothing. This is not an empty answer. Report it to the gateway operator." />;
    case "invalid":
      return <AccessDenied title="Question not accepted" detail="The gateway did not accept this question. Only the five reviewed questions can be asked. Nothing was released." />;
    case "signed-out":
      return <AccessDenied title="Signed out" detail="Your gateway session ended. Sign in again with your wallet, then ask the question again. Nothing was released." />;
    case "unavailable":
      return (
        <ServiceUnavailable
          detail="The gateway or a service it depends on (storage, keys or the chain) could not complete the question, so no clinical data was released. You can try again safely: the gateway checks the permission again before anything is released."
          onRetry={onRetry}
        />
      );
  }
}
