import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { USE_MOCK } from "../../api/records";
import { useWorkspace } from "../../app/workspace";
import {
  CLINICAL_TEMPLATES, QUERY_SERVICE_CONNECTED, classifyQueryFailure, evaluationWindow, runTemplate,
  type QueryFailure, type QueryResult, type TemplateId,
} from "../../api/clinicalQueries";
import { listGrantsReceived, readGrant, type GrantRow } from "../../chain/grants";
import { checkAnchor } from "../../chain/releases";
import { CHAIN_MOVED_EVENT } from "../../chain/transactions";
import { QueryFailureView, QueryResultView, type AnchorCheck } from "../../components/QueryResultView";
import { groupByStatus, timeLeft } from "../../chain/grantView";
import { SourceChip } from "../../components/DataCards";
import { RESOURCE_LABEL, formatEpoch, shortHex } from "../../components/format";
import { InfoTip } from "../../components/InfoTip";
import { PageHeader } from "../../components/PageHeader";
import { recipientName } from "../../components/Recipient";
import { AccessDenied, Loading, ServiceUnavailable } from "../../components/StatusMessage";
import { PURPOSE_LABEL, Purpose, type Address, type Bytes32, type GrantStatus, type UnixSeconds } from "../../types/models";
import { NETWORK_NAME } from "../../wallet/wallet";

type RunState =
  | { kind: "idle" }
  | { kind: "running" }
  | { kind: "done"; result: QueryResult; anchor: AnchorCheck }
  | { kind: "failed"; failure: QueryFailure };

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; active: GrantRow[]; chainTime: UnixSeconds }
  | { kind: "unavailable" };

const DAY_FMT = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const day = (s: UnixSeconds) => DAY_FMT.format(new Date(s * 1000));

function patientLabel(owner: Address): string {
  return recipientName(owner) ?? `Unknown wallet ${shortHex(owner, 6, 4)}`;
}

/**
 * C3: choose an active treatment permission and one of the five reviewed questions, and run it through
 * the gateway (`POST /api/queries/{T}`). The gateway checks the permission, decrypts only its versions,
 * anchors a receipt on chain and only then answers; the page then checks that anchor on chain itself.
 * In the synthetic setup there is no gateway, so Run stays disabled and nothing is requested.
 */
export function ClinicianQueriesPage() {
  const { live, account, base } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [templateId, setTemplateId] = useState<TemplateId>("T1");
  const [run, setRun] = useState<RunState>({ kind: "idle" });

  const refresh = useCallback(async (me: Address) => {
    setLoad({ kind: "loading" });
    try {
      const { rows, chainTime } = await listGrantsReceived(me);
      // Only treatment permissions can serve clinical questions (a research grant cannot, FR-23).
      const active = groupByStatus(rows).active.filter((r) => r.grant.purpose === Purpose.Treatment);
      setLoad({ kind: "ready", active, chainTime });
    } catch {
      setLoad({ kind: "unavailable" });
    }
  }, []);

  useEffect(() => {
    if (live && account) void refresh(account);
  }, [live, account, refresh]);

  const wanted = params.get("grant");
  const selected = useMemo(() => {
    if (load.kind !== "ready") return null;
    return load.active.find((r) => r.grant.grantId === wanted) ?? load.active[0] ?? null;
  }, [load, wanted]);

  const template = CLINICAL_TEMPLATES.find((t) => t.id === templateId)!;

  // A new choice clears the previous answer, so a result is never shown under the wrong question.
  useEffect(() => setRun({ kind: "idle" }), [templateId, selected?.grant.grantId]);

  // Bring the answer (or the reason there is none) into view once the run ends, and move focus to it.
  const resultRef = useRef<HTMLDivElement>(null);
  const ended = run.kind === "done" || run.kind === "failed" ? run : null;
  useEffect(() => {
    if (!ended) return;
    const box = resultRef.current;
    if (!box) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    (box.querySelector("h2") as HTMLElement | null)?.focus({ preventScroll: true });
  }, [ended]);

  async function runQuestion(grantId: Bytes32, patient: Address) {
    setRun({ kind: "running" });
    let result: QueryResult;
    try {
      result = await runTemplate(templateId, grantId, patient);
    } catch (e) {
      // The gateway answers 403 for every denial; the chain says whether the permission was revoked or ended.
      let now: { status: GrantStatus; revokedAt: number; expiresAt: number } | null = null;
      try {
        const g = await readGrant(grantId);
        now = { status: g.status, revokedAt: g.grant.revokedAt, expiresAt: g.grant.expiresAt };
      } catch {
        now = null;
      }
      setRun({ kind: "failed", failure: classifyQueryFailure(e, now) });
      return;
    }
    await verifyAnchor(result, grantId);
  }

  /**
   * Compares the answer's receipt with the chain at the block the gateway names (see checkAnchor). Only
   * reads the chain: running it again for the same answer sends no query and records no release.
   */
  async function verifyAnchor(result: QueryResult, grantId: Bytes32) {
    setRun({ kind: "done", result, anchor: "checking" });
    const anchor: AnchorCheck = await checkAnchor({
      releaseId: result.releaseId,
      receiptCommitment: result.receipt.receiptCommitment,
      grantId,
      anchorBlock: result.receipt.anchorBlock,
    });
    // Only the answer this check started for: a newer run replaces it.
    setRun((r) => (r.kind === "done" && r.result.releaseId === result.releaseId ? { kind: "done", result, anchor } : r));
    window.dispatchEvent(new Event(CHAIN_MOVED_EVENT));
  }

  const header = (
    <PageHeader
      sources={USE_MOCK ? ["chain", "gateway"] : ["chain", "gateway-live"]}
      title="Clinical queries"
      description="Ask one of five reviewed questions about records a patient has shared with you for treatment."
    />
  );

  if (!live || !account) {
    return (
      <>
        {header}
        <AccessDenied title="Wrong network" detail={`Switch MetaMask to ${NETWORK_NAME} to use your permissions.`} />
      </>
    );
  }
  if (load.kind === "loading") return <>{header}<Loading label="Reading your active permissions from the chain…" /></>;
  if (load.kind === "unavailable") {
    return (
      <>
        {header}
        <ServiceUnavailable
          detail="Your permissions could not be read from the chain. Check that Anvil is running and the contracts are deployed."
          onRetry={() => void refresh(account)}
        />
      </>
    );
  }
  if (!selected) {
    return (
      <>
        {header}
        <AccessDenied
          title="No active treatment permission"
          detail="Questions can only be asked under a permission that is active on the chain. Expired or revoked permissions cannot be used. Ask the patient to share again."
        />
        <p><Link className="link-btn" to={`${base}/access`}>See all your permissions</Link></p>
      </>
    );
  }

  const win = evaluationWindow(load.chainTime);
  const wantedMissing = wanted !== null && wanted !== selected.grant.grantId;

  return (
    <>
      {header}
      <div className={`notice ${QUERY_SERVICE_CONNECTED ? "notice-info" : "notice-warn"} notice-row`} role="status">
        <p>
          {QUERY_SERVICE_CONNECTED ? (
            <>Each question is checked by the gateway against the permission on the chain and recorded there as a release the patient can see.</>
          ) : (
            <><strong>The query service is not connected in this synthetic setup.</strong> Choosing works; running a question needs the gateway. Nothing has been requested, decrypted or released.</>
          )}
        </p>
        <InfoTip label="How a question runs">
          <p>The gateway checks the permission on the chain, decrypts only the record versions in it and runs the reviewed template.</p>
          <p>It re-checks the permission and records a release receipt on the chain before any answer is shown.</p>
        </InfoTip>
      </div>
      {wantedMissing && (
        <p className="notice notice-info" role="status">
          The permission in the link is no longer active, so the first active one is selected instead.
        </p>
      )}

      <div className="query-layout">
        <section className="panel" aria-labelledby="q-perm">
          <header className="panel-head">
            <div className="row">
              <h2 id="q-perm">Permission</h2>
              <SourceChip source="chain" />
            </div>
          </header>
          {/* A radio list instead of a select: every option shows in full at any width or zoom. */}
          <fieldset className={`pick-list pick-compact${load.active.length > 4 ? " pick-scroll" : ""}`} id="grant-picker">
            <legend className="field-label">Patient and permission</legend>
            {load.active.map(({ grant }) => {
              const on = grant.grantId === selected.grant.grantId;
              return (
                <label key={grant.grantId} className={`pick${on ? " is-on" : ""}`}>
                  <input
                    type="radio"
                    name="grant"
                    value={grant.grantId}
                    checked={on}
                    onChange={() => setParams({ grant: grant.grantId }, { replace: true })}
                  />
                  <span className="pick-body">
                    <span className="pick-title">{patientLabel(grant.owner)}</span>
                    <span className="small muted">
                      {PURPOSE_LABEL[grant.purpose]} · {timeLeft(grant.expiresAt, load.chainTime)} · <span className="mono">{shortHex(grant.grantId, 6, 4)}</span>
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          <dl className="kv small">
            <dt>Patient</dt>
            <dd>{patientLabel(selected.grant.owner)} <span className="mono muted">{shortHex(selected.grant.owner, 6, 4)}</span></dd>
            <dt>Ends</dt>
            <dd>{formatEpoch(selected.grant.expiresAt)} · {timeLeft(selected.grant.expiresAt, load.chainTime)}</dd>
            <dt>Permission</dt>
            <dd className="mono" title={selected.grant.grantId}>{shortHex(selected.grant.grantId, 10, 8)}</dd>
          </dl>
        </section>

        <section className="panel" aria-labelledby="q-template">
          <header className="panel-head">
            <h2 id="q-template">Question</h2>
            <p className="small muted">Only these reviewed questions can be asked. There is no free query text.</p>
          </header>
          <fieldset className="template-list">
            <legend className="sr-only">Choose a question</legend>
            {CLINICAL_TEMPLATES.map((t) => (
              <label key={t.id} className={`template${t.id === templateId ? " is-on" : ""}`}>
                <input type="radio" name="template" value={t.id} checked={t.id === templateId} onChange={() => setTemplateId(t.id)} />
                <span className="template-body">
                  <span className="template-title">{t.title}</span>
                  <span className="small muted">{t.question}</span>
                </span>
                <span className="chip">{RESOURCE_LABEL[t.recordType]}</span>
              </label>
            ))}
          </fieldset>
          <section className="run-bar" aria-labelledby="q-run">
            <h3 id="q-run" className="sr-only">Run</h3>
            <div className="run-facts">
              <span><strong>{template.title}</strong></span>
              <span>
                {template.usesInterval
                  ? `Interval: ${day(win.start)} to ${day(win.end)} (end not included), UTC, from chain time`
                  : "Current status, no interval"}
              </span>
              <span>Searches only the record versions in this permission.</span>
              {template.note && <span>{template.note}</span>}
            </div>
            <button
              type="button"
              className="btn"
              disabled={!QUERY_SERVICE_CONNECTED || run.kind === "running"}
              aria-describedby="run-why"
              onClick={() => void runQuestion(selected.grant.grantId, selected.grant.owner)}
            >
              {run.kind === "running" ? "Running…" : "Run question"}
            </button>
            <p id="run-why" className="small muted run-why">
              {QUERY_SERVICE_CONNECTED
                ? "The answer lists each matching record with its source version and the receipt recorded on the chain."
                : "Disabled: the synthetic setup has no gateway to check the permission and answer the question."}
            </p>
          </section>
          {run.kind === "running" && (
            <p className="notice notice-info" role="status">
              The gateway is checking the permission, decrypting only its record versions and recording the release on the chain. The answer appears once the chain has confirmed it.
            </p>
          )}
        </section>
      </div>

      <div aria-live="polite" ref={resultRef} className="result-anchor">
        {run.kind === "done" && (
          <QueryResultView
            result={run.result}
            anchor={run.anchor}
            onRunAgain={() => void runQuestion(selected.grant.grantId, selected.grant.owner)}
            onCheckAgain={() => void verifyAnchor(run.result, selected.grant.grantId)}
          />
        )}
        {run.kind === "failed" && (
          <section className="panel" aria-labelledby="q-failed" data-query-failure={run.failure.kind}>
            <h2 id="q-failed" className="sr-only" tabIndex={-1}>Result</h2>
            <QueryFailureView failure={run.failure} onRetry={() => void runQuestion(selected.grant.grantId, selected.grant.owner)} />
            {(run.failure.kind === "revoked" || run.failure.kind === "expired") && (
              <p><button type="button" className="link-btn" onClick={() => void refresh(account)}>Refresh your permissions</button></p>
            )}
          </section>
        )}
      </div>
    </>
  );
}
