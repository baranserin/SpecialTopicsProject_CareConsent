import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { USE_MOCK } from "../../api/records";
import { RESEARCH_FIELDS, checkStudyPurpose, clearTermsDraft, fieldLabel, saveTermsDraft, sendTerms, termsErrorMessage } from "../../api/research";
import { useWorkspace } from "../../app/workspace";
import { listRegisteredVersions, loadResearcherLedger, fundResearch, syntheticVersionsFor, type RegisteredVersion } from "../../chain/research";
import { RESEARCH_DURATIONS, parseFee, parsePatient } from "../../chain/researchView";
import type { TxState } from "../../chain/transactions";
import { SourceChip } from "../../components/DataCards";
import { formatEpoch, shortHex } from "../../components/format";
import { Icon } from "../../components/icons";
import { InfoTip } from "../../components/InfoTip";
import { PageHeader } from "../../components/PageHeader";
import { recipientName } from "../../components/Recipient";
import { AccessDenied, EmptyState, Loading, ServiceUnavailable } from "../../components/StatusMessage";
import { TxProgress } from "../../components/TxProgress";
import { ANVIL_ACCOUNTS } from "../../mocks/mockData";
import { computeScopeCommitment, type Address, type Bytes32 } from "../../types/models";
import { NETWORK_NAME } from "../../wallet/wallet";

type Versions =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; list: RegisteredVersion[]; source: "chain" | "synthetic" }
  | { kind: "unavailable" };

/**
 * R2: fund a research request on chain. The patient, the record versions (opaque identifiers the
 * patient registered on chain), the expiry and the fee are real contract inputs. The study purpose
 * and requested fields travel through the gateway, which does not take them yet, so they are not asked for.
 */
export function ResearcherNewRequestPage() {
  const { live, account, base } = useWorkspace();
  const [patientText, setPatientText] = useState("");
  const [patientTouched, setPatientTouched] = useState(false);
  const [versions, setVersions] = useState<Versions>({ kind: "idle" });
  const [picked, setPicked] = useState<Set<Bytes32>>(new Set());
  const [durationId, setDurationId] = useState(RESEARCH_DURATIONS[0].id);
  const [feeText, setFeeText] = useState("50");
  const [feeTouched, setFeeTouched] = useState(false);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [done, setDone] = useState<{ fee: bigint; expiresAt: number; requestId: Bytes32; versionIds: Bytes32[]; purpose: string; fields: string[]; patient: Address } | null>(null);
  const [purposeText, setPurposeText] = useState("");
  const [purposeTouched, setPurposeTouched] = useState(false);
  const [fields, setFields] = useState<Set<string>>(new Set());
  const [terms, setTerms] = useState<{ phase: "idle" | "sending" | "sent" } | { phase: "failed"; message: string }>({ phase: "idle" });

  const patient = parsePatient(patientText, account);
  const fee = balance === null ? null : parseFee(feeText, balance);
  const duration = RESEARCH_DURATIONS.find((d) => d.id === durationId)!;
  const busy = tx.phase === "awaiting-signature" || tx.phase === "pending";

  const loadBalance = useCallback(async (me: Address) => {
    try {
      setBalance((await loadResearcherLedger(me)).balance);
    } catch {
      setBalance(null);
    }
  }, []);

  useEffect(() => {
    if (live && account) void loadBalance(account);
  }, [live, account, loadBalance]);

  const patientAddr = patient.ok ? patient.value : null;
  const loadVersions = useCallback(async (p: Address) => {
    setVersions({ kind: "loading" });
    try {
      const registered = await listRegisteredVersions(p);
      // Registered versions always win. Without any (registration needs the gateway), the synthetic
      // P01 versions the patient workspace shares are offered instead, labelled as such.
      const synthetic = registered.length === 0 ? syntheticVersionsFor(p) : [];
      setVersions(synthetic.length > 0 ? { kind: "ready", list: synthetic, source: "synthetic" } : { kind: "ready", list: registered, source: "chain" });
    } catch {
      setVersions({ kind: "unavailable" });
    }
  }, []);

  useEffect(() => {
    setPicked(new Set());
    if (!live || !patientAddr) {
      setVersions({ kind: "idle" });
      return;
    }
    void loadVersions(patientAddr);
  }, [live, patientAddr, loadVersions]);

  const commitment = useMemo(() => {
    if (!patientAddr || picked.size === 0) return null;
    try {
      return computeScopeCommitment(patientAddr, [...picked]);
    } catch {
      return null;
    }
  }, [patientAddr, picked]);

  const problems: string[] = [];
  if (!patient.ok) problems.push("a valid patient address");
  if (picked.size === 0) problems.push("at least one record version");
  if (!fee || !fee.ok) problems.push("a valid fee");
  const purposeProblem = USE_MOCK ? null : checkStudyPurpose(purposeText);
  if (purposeProblem) problems.push("a study purpose");
  if (!USE_MOCK && fields.size === 0) problems.push("at least one requested field");
  const ready = problems.length === 0 && commitment !== null && !busy;

  function toggle(id: Bytes32) {
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function submit() {
    setPatientTouched(true);
    setFeeTouched(true);
    setPurposeTouched(true);
    if (!ready || !account || !patientAddr || !commitment || !fee?.ok) return;
    const result = await fundResearch(
      { researcher: account, patient: patientAddr, scopeCommitment: commitment, fee: fee.value, durationSeconds: duration.seconds },
      setTx,
    );
    if (result.tx.phase === "confirmed") {
      const d = { fee: fee.value, expiresAt: result.expiresAt, requestId: result.requestId, versionIds: [...picked], purpose: purposeText.trim(), fields: [...fields].sort(), patient: patientAddr };
      setDone(d);
      setPicked(new Set());
      void loadBalance(account);
      // K3: fix the terms at the gateway right away. A failure keeps the request funded; retry below
      // or later from Research requests (the draft survives a reload in this tab, until sign-out).
      if (!USE_MOCK) {
        saveTermsDraft(account, { requestId: d.requestId, studyPurpose: d.purpose, fields: d.fields, versionIds: d.versionIds });
        void deliverTerms(account, d);
      }
    }
  }

  /** Back to an empty form for a new request (the funded one stays in Research requests). */
  function startAnother() {
    setDone(null);
    setTerms({ phase: "idle" });
    setTx({ phase: "idle" });
    setPicked(new Set());
    setFields(new Set());
    setPurposeText("");
    setPurposeTouched(false);
  }

  async function deliverTerms(researcher: string, d: { requestId: Bytes32; versionIds: Bytes32[]; purpose: string; fields: string[] }) {
    setTerms({ phase: "sending" });
    try {
      await sendTerms(d.requestId, d.purpose, d.fields, d.versionIds);
      clearTermsDraft(researcher, d.requestId);
      setTerms({ phase: "sent" });
    } catch (e) {
      setTerms({ phase: "failed", message: termsErrorMessage(e) });
    }
  }

  const header = (
    <PageHeader
      sources={USE_MOCK ? ["chain", "gateway"] : ["chain", "gateway-live"]}
      title="New research request"
      description="Ask one patient for selected record versions for a study, and fund the fee with test credits."
    />
  );

  if (!live || !account) {
    return (
      <>
        {header}
        <AccessDenied title="Wrong network" detail={`Switch MetaMask to ${NETWORK_NAME} to create a research request.`} />
      </>
    );
  }

  const patientError = patientTouched && !patient.ok ? patient.error : null;
  const feeError = feeTouched && fee && !fee.ok ? fee.error : null;
  const knownName = patientAddr ? recipientName(patientAddr) : null;

  return (
    <>
      {header}

      {done ? (
        <section className="panel funded-summary" aria-labelledby="funded-heading" data-funded={done.requestId.toLowerCase()}>
          <div className="done-head">
            <span className="done-icon" aria-hidden="true"><Icon name="check" size={20} /></span>
            <div>
              <h2 id="funded-heading">Request funded</h2>
              <p className="small muted">Confirmed on the chain. Test credits only: no real money is involved.</p>
            </div>
          </div>
          <p className="notice notice-ok" role="status">
            Request funded. {done.fee.toString()} test credits are in escrow until {formatEpoch(done.expiresAt)} (chain time).
            The patient can refuse it, which returns the fee to you.
          </p>
          <dl className="kv small">
            <dt>Patient</dt>
            <dd>{recipientName(done.patient) ?? "Patient"} <span className="mono muted" title={done.patient}>{shortHex(done.patient, 6, 4)}</span></dd>
            <dt>Record versions</dt>
            <dd>{done.versionIds.length}</dd>
            {!USE_MOCK && (
              <>
                <dt>Fields</dt>
                <dd>{done.fields.map(fieldLabel).join(", ")}</dd>
                <dt>Study purpose</dt>
                <dd>{done.purpose}</dd>
              </>
            )}
            <dt>Fee in escrow</dt>
            <dd>{done.fee.toString()} test credits</dd>
            <dt>Ends</dt>
            <dd>{formatEpoch(done.expiresAt)} (chain time)</dd>
            <dt>Available balance</dt>
            <dd data-balance>{balance === null ? "…" : `${balance.toString()} test credits`}</dd>
            <dt>Request ID</dt>
            <dd className="mono" title={done.requestId}>{shortHex(done.requestId, 10, 8)}</dd>
          </dl>
          {terms.phase === "sending" && <p className="notice notice-info" role="status">Sending the study purpose, fields and versions to the gateway…</p>}
          {terms.phase === "sent" && (
            <p className="notice notice-ok" role="status" data-terms="sent">
              Terms fixed at the gateway: the patient now sees the purpose, the fields ({done.fields.map(fieldLabel).join(", ")}) and the versions, and can approve or refuse.
            </p>
          )}
          {terms.phase === "failed" && (
            <div className="notice notice-error" role="alert" data-terms="failed">
              <p>{terms.message} Until the terms are sent, the patient sees the request without them and cannot approve it.</p>
              <button type="button" className="btn btn-sm" onClick={() => { if (account) void deliverTerms(account, done); }}>Send terms again</button>
            </div>
          )}
          <div className="row-gap">
            <Link className="btn" to={`${base}/requests`}>View your request</Link>
            <button type="button" className="btn btn-outline" onClick={startAnother} disabled={terms.phase === "sending"}>
              Create another request
            </button>
          </div>
        </section>
      ) : (
        <>
      <div className="notice notice-info notice-row">
        <p>
          {USE_MOCK ? (
            <><strong>The patient can refuse this request but cannot approve it here:</strong> the study purpose and fields travel through the gateway, which this synthetic setup does not have.</>
          ) : (
            <>Funding is a transaction; the purpose, fields and versions are then fixed at the gateway, where they cannot change. The patient approves research separately from any treatment sharing.</>
          )}
        </p>
        <InfoTip label="What the patient sees">
          <p>Today the patient sees your address, the fee, the expiry and a commitment to the chosen record versions.</p>
          <p>If they refuse, or the request expires unanswered, the fee comes back to you.</p>
        </InfoTip>
      </div>

      <form
        className="rq-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <section className="panel" aria-labelledby="rq-patient">
          <header className="panel-head">
            <h2 id="rq-patient">Patient</h2>
          </header>
          <div className="field">
            <label htmlFor="rq-patient-input">Patient wallet address</label>
            <div className="field-row">
              <input
                id="rq-patient-input"
                type="text"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                className="mono"
                placeholder="0x…"
                value={patientText}
                aria-invalid={patientError ? true : undefined}
                aria-describedby={`rq-patient-help${patientError ? " rq-patient-err" : ""}`}
                onChange={(e) => setPatientText(e.target.value)}
                onBlur={() => setPatientTouched(true)}
              />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => { setPatientText(ANVIL_ACCOUNTS.patient); setPatientTouched(true); }}>
                Use patient P01
              </button>
            </div>
            <p id="rq-patient-help" className="small muted">
              {knownName ? `${knownName} (development account).` : "The patient shares this address with you. No name or identifier is typed here."}
            </p>
            {patientError && <p id="rq-patient-err" className="error-text small" role="alert">{patientError}</p>}
          </div>
        </section>

        <section className="panel" aria-labelledby="rq-versions">
          <header className="panel-head">
            <div className="row">
              <h2 id="rq-versions">Record versions</h2>
              <SourceChip source={versions.kind === "ready" && versions.source === "synthetic" ? "demo" : "chain"} />
            </div>
            <p className="small muted">
              Versions this patient registered on the chain. Only opaque identifiers and dates are public; titles and
              contents are not.
            </p>
          </header>
          {versions.kind === "ready" && versions.source === "synthetic" && (
            <p className="notice notice-warn" role="status">
              No version is registered on the chain for this patient yet; registration needs the gateway&rsquo;s import. These
              are the <strong>synthetic P01 versions</strong> the patient workspace shares, shown as identifiers only and not
              registered on the chain. Funding commits to them like any other version list.
            </p>
          )}
          {versions.kind === "idle" && <p className="small muted">Enter a valid patient address first.</p>}
          {versions.kind === "loading" && <Loading label="Reading the patient's registered versions…" />}
          {versions.kind === "unavailable" && (
            <ServiceUnavailable detail="The registered versions could not be read from the chain." onRetry={() => patientAddr && void loadVersions(patientAddr)} />
          )}
          {versions.kind === "ready" && versions.list.length === 0 && (
            <EmptyState
              title="No record versions registered for this patient"
              detail={`This is not an error. Versions are registered when the patient imports records through the gateway${USE_MOCK ? ", which is not connected yet" : ""}. Without a registered version there is nothing to request.`}
            />
          )}
          {versions.kind === "ready" && versions.list.length > 0 && (
            <fieldset className="pick-list">
              <legend className="sr-only">Choose record versions</legend>
              {versions.list.map((v) => (
                <label key={v.versionId} className={`pick${picked.has(v.versionId) ? " is-on" : ""}${v.retired ? " is-off" : ""}`}>
                  <input type="checkbox" value={v.versionId} checked={picked.has(v.versionId)} disabled={v.retired} onChange={() => toggle(v.versionId)} />
                  <span className="pick-body">
                    <span className="mono pick-title" title={v.versionId}>{shortHex(v.versionId, 12, 10)}</span>
                    <span className="small muted">{versions.source === "synthetic" ? "Synthetic version · dated" : "Registered"} {formatEpoch(v.registeredAt)}</span>
                  </span>
                  {v.retired ? <span className="badge badge-retired">Retired</span> : v.superseded ? <span className="badge badge-superseded">Corrected later</span> : null}
                </label>
              ))}
            </fieldset>
          )}
          {picked.size > 0 && <p className="small" role="status">{picked.size} version{picked.size === 1 ? "" : "s"} selected.</p>}
        </section>

        <section className="panel" aria-labelledby="rq-terms">
          <header className="panel-head">
            <h2 id="rq-terms">Terms</h2>
          </header>
          <fieldset className="field">
            <legend className="field-label">Request ends after</legend>
            <div className="choice-row">
              {RESEARCH_DURATIONS.map((d) => (
                <label key={d.id} className={`choice-pill${d.id === durationId ? " is-on" : ""}`}>
                  <input type="radio" name="rq-duration" value={d.id} checked={d.id === durationId} onChange={() => setDurationId(d.id)} />
                  {d.label}
                </label>
              ))}
            </div>
            <p className="small muted">Counted from the confirmation, by chain time. After that, unanswered credits can be refunded.</p>
          </fieldset>
          <div className="field">
            <label htmlFor="rq-fee">Fee in test credits</label>
            <input
              id="rq-fee"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className="num fee-input"
              value={feeText}
              aria-invalid={feeError ? true : undefined}
              aria-describedby={`rq-fee-help${feeError ? " rq-fee-err" : ""}`}
              onChange={(e) => setFeeText(e.target.value)}
              onBlur={() => setFeeTouched(true)}
            />
            <p id="rq-fee-help" className="small muted">
              {balance === null ? "Your balance could not be read." : `Available: ${balance.toString()} test credits. They have no monetary value.`}
            </p>
            {feeError && <p id="rq-fee-err" className="error-text small" role="alert">{feeError}</p>}
          </div>
        </section>

        <section className="panel" aria-labelledby="rq-gw">
          <header className="panel-head">
            <div className="row">
              <h2 id="rq-gw">Study purpose and requested fields</h2>
              <SourceChip source={USE_MOCK ? "gateway" : "gateway-live"} />
            </div>
          </header>
          {USE_MOCK ? (
            <p className="small muted">
              These terms are delivered to the patient by the gateway and are not stored on the chain. This synthetic setup has no
              gateway, so they are not asked for here.
            </p>
          ) : (
            <>
              <p className="small muted">Delivered to the patient by the gateway, not stored on the chain, and fixed once sent.</p>
              <div className="field">
                <label htmlFor="rq-purpose">Study purpose</label>
                <textarea
                  id="rq-purpose"
                  rows={3}
                  maxLength={500}
                  value={purposeText}
                  aria-invalid={purposeTouched && purposeProblem ? true : undefined}
                  aria-describedby={purposeTouched && purposeProblem ? "rq-purpose-err" : "rq-purpose-help"}
                  onChange={(e) => setPurposeText(e.target.value)}
                  onBlur={() => setPurposeTouched(true)}
                />
                <p id="rq-purpose-help" className="small muted">8 to 500 characters of plain text. The patient reads this before deciding.</p>
                {purposeTouched && purposeProblem && <p id="rq-purpose-err" className="error-text small" role="alert">{purposeProblem}</p>}
              </div>
              <fieldset className="pick-list">
                <legend className="field-label">Requested fields</legend>
                <p className="small muted">Only these approved elements can be exported. Names, identifiers, notes and references are never released.</p>
                {RESEARCH_FIELDS.map((f) => (
                  <label key={f.id} className={`pick${fields.has(f.id) ? " is-on" : ""}`}>
                    <input
                      type="checkbox"
                      value={f.id}
                      checked={fields.has(f.id)}
                      onChange={() => setFields((s) => { const n = new Set(s); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })}
                    />
                    <span className="pick-body">
                      <span className="pick-title">{f.label}</span>
                      <span className="small muted mono">{f.id}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </section>

        <section className="panel" aria-labelledby="rq-review">
          <header className="panel-head">
            <h2 id="rq-review">Review and fund</h2>
          </header>
          <dl className="summary">
            <div><dt>Patient</dt><dd>{patientAddr ? <>{knownName ?? "Unknown wallet"} <span className="mono muted">{shortHex(patientAddr, 6, 4)}</span></> : "Not chosen"}</dd></div>
            <div><dt>Record versions</dt><dd>{picked.size === 0 ? "None selected" : `${picked.size} selected`}</dd></div>
            <div><dt>Scope commitment</dt><dd className="mono" title={commitment ?? undefined}>{commitment ? shortHex(commitment, 12, 10) : "Computed once versions are selected"}</dd></div>
            <div><dt>Fee</dt><dd>{fee?.ok ? `${fee.value.toString()} test credits, held in escrow` : "Not valid yet"}</dd></div>
            <div><dt>Ends</dt><dd>{duration.label} after confirmation (chain time)</dd></div>
            {!USE_MOCK && <div><dt>Fields</dt><dd>{fields.size === 0 ? "None selected" : [...fields].map(fieldLabel).join(", ")}</dd></div>}
          </dl>
          <ul className="fact-list small">
            <li>The fee leaves your balance now and is held by the contract.</li>
            <li>The patient is paid only after approving and after the gateway releases the export once.</li>
            <li>If the patient refuses, or the request expires unanswered, the fee comes back to you.</li>
          </ul>
          <TxProgress state={tx} />
          <div className="row-gap">
            <button type="submit" className="btn" disabled={busy} aria-describedby={ready ? undefined : "rq-missing"}>
              {busy ? "Waiting…" : tx.phase === "idle" || tx.phase === "confirmed" ? "Fund in MetaMask" : "Try again"}
            </button>
            {!ready && !busy && <span id="rq-missing" className="small muted">Still needed: {problems.join(", ") || "a version list"}.</span>}
          </div>
        </section>
      </form>
        </>
      )}
    </>
  );
}
