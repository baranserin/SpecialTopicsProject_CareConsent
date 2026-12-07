import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GATEWAY_GAP, USE_MOCK } from "../../api/records";
import { useWorkspace } from "../../app/workspace";
import { listRegisteredVersions, loadResearcherLedger, fundResearch, syntheticVersionsFor, type RegisteredVersion } from "../../chain/research";
import { RESEARCH_DURATIONS, parseFee, parsePatient } from "../../chain/researchView";
import type { TxState } from "../../chain/transactions";
import { SourceChip } from "../../components/DataCards";
import { formatEpoch, shortHex } from "../../components/format";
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
  const [done, setDone] = useState<{ fee: bigint; expiresAt: number } | null>(null);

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
    if (!ready || !account || !patientAddr || !commitment || !fee?.ok) return;
    const result = await fundResearch(
      { researcher: account, patient: patientAddr, scopeCommitment: commitment, fee: fee.value, durationSeconds: duration.seconds },
      setTx,
    );
    if (result.tx.phase === "confirmed") {
      setDone({ fee: fee.value, expiresAt: result.expiresAt });
      setPicked(new Set());
      void loadBalance(account);
    }
  }

  const header = (
    <PageHeader
      sources={["chain", "gateway"]}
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

      {done && (
        <div className="notice notice-ok" role="status">
          <p>
            Request funded. {done.fee.toString()} test credits are in escrow until {formatEpoch(done.expiresAt)} (chain time).
            The patient can refuse it, which returns the fee to you.
          </p>
          <p><Link className="link-btn" to={`${base}/requests`}>See it in Research requests</Link></p>
        </div>
      )}

      <div className="notice notice-info notice-row">
        <p>
          <strong>The patient can refuse this request but cannot approve it yet:</strong> the study purpose and fields
          travel through the gateway, {GATEWAY_GAP}.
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
                  <input type="checkbox" checked={picked.has(v.versionId)} disabled={v.retired} onChange={() => toggle(v.versionId)} />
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
              <SourceChip source="gateway" />
            </div>
          </header>
          <p className="small muted">
            These terms are delivered to the patient by the gateway and are not stored on the chain. They cannot be sent
            yet, so they are not asked for here.
          </p>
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
  );
}
