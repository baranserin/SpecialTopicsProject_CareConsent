import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { USE_MOCK } from "../../api/records";
import { useWorkspace } from "../../app/workspace";
import { CLINICAL_TEMPLATES, QUERY_SERVICE_CONNECTED, evaluationWindow, type TemplateId } from "../../api/clinicalQueries";
import { listGrantsReceived, type GrantRow } from "../../chain/grants";
import { groupByStatus, timeLeft } from "../../chain/grantView";
import { SourceChip } from "../../components/DataCards";
import { RESOURCE_LABEL, formatEpoch, shortHex } from "../../components/format";
import { InfoTip } from "../../components/InfoTip";
import { PageHeader } from "../../components/PageHeader";
import { recipientName } from "../../components/Recipient";
import { AccessDenied, Loading, ServiceUnavailable } from "../../components/StatusMessage";
import { PURPOSE_LABEL, Purpose, type Address, type UnixSeconds } from "../../types/models";
import { NETWORK_NAME } from "../../wallet/wallet";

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
 * C3: choose an active treatment permission and one of the five reviewed questions.
 * Running a question is the gateway's job; until it is connected the Run button stays disabled
 * and nothing is requested, decrypted or released.
 */
export function ClinicianQueriesPage() {
  const { live, account, base } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [templateId, setTemplateId] = useState<TemplateId>("T1");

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

  const header = (
    <PageHeader
      sources={["chain", "gateway"]}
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
      <div className="notice notice-warn notice-row" role="status">
        <p>
          <strong>{USE_MOCK ? "The query service is not connected yet." : "The gateway does not offer the query service yet."}</strong> Choosing works; running a question needs the gateway.
          Nothing has been requested, decrypted or released.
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
          <fieldset className="pick-list" id="grant-picker">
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
                      {PURPOSE_LABEL[grant.purpose]} · until {day(grant.expiresAt)} · {timeLeft(grant.expiresAt, load.chainTime)}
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
        </section>
      </div>

      <section className="panel" aria-labelledby="q-run">
        <header className="panel-head">
          <h2 id="q-run">Run</h2>
        </header>
        <dl className="kv small">
          <dt>Question</dt>
          <dd>{template.title}</dd>
          <dt>Interval</dt>
          <dd>
            {template.usesInterval
              ? `${day(win.start)} to ${day(win.end)} (end not included), UTC, from chain time`
              : "Current status, no interval"}
          </dd>
          <dt>Records searched</dt>
          <dd>Only the record versions in this permission</dd>
        </dl>
        {template.note && <p className="small muted">{template.note}</p>}
        <div className="row-gap">
          <button type="button" className="btn" disabled={!QUERY_SERVICE_CONNECTED} aria-describedby="run-why">
            Run question
          </button>
          <span id="run-why" className="small muted">
            {USE_MOCK
              ? "Disabled: the gateway that checks the permission and answers the question is not connected yet."
              : "Disabled: the gateway does not answer clinical questions yet."}
          </span>
        </div>
        <p className="small muted">
          When it is connected, an answer lists each matching record with its source version and the release receipt the
          gateway records on the chain. &ldquo;No matching records&rdquo;, &ldquo;access denied&rdquo; and &ldquo;service unavailable&rdquo; are shown as different results.
        </p>
      </section>
    </>
  );
}
