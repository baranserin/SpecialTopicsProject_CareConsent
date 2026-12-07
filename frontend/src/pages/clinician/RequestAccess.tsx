import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AccessDeniedError, GatewayAuthError, ValidationError } from "../../api/gateway";
import { USE_MOCK } from "../../api/records";
import { createTreatmentRequest, type AccessRequestItem } from "../../api/requests";
import { useWorkspace } from "../../app/workspace";
import { EXPIRY_PRESETS } from "../../chain/grants";
import { listRegisteredVersions, type RegisteredVersion } from "../../chain/research";
import { parsePatient } from "../../chain/researchView";
import { SourceChip } from "../../components/DataCards";
import { formatEpoch, shortHex } from "../../components/format";
import { Icon } from "../../components/icons";
import { PageHeader } from "../../components/PageHeader";
import { recipientName } from "../../components/Recipient";
import { EmptyState, Loading, ServiceUnavailable } from "../../components/StatusMessage";
import { ANVIL_ACCOUNTS } from "../../mocks/mockData";
import type { Address, Bytes32 } from "../../types/models";

type Versions = { kind: "idle" } | { kind: "loading" } | { kind: "ready"; list: RegisteredVersion[] } | { kind: "unavailable" };
type Send = { phase: "idle" | "sending" } | { phase: "sent"; request: AccessRequestItem } | { phase: "failed"; message: string };

const DAYS: Record<string, number> = { "30d": 30, "7d": 7, "1d": 1 };

function sendErrorMessage(e: unknown): string {
  if (e instanceof GatewayAuthError) return "Your gateway session ended. Sign in again, then send the request.";
  if (e instanceof ValidationError) return "The gateway did not accept this request. Check that the address belongs to a patient of this gateway and that the versions are selected.";
  if (e instanceof AccessDeniedError) return "The gateway does not allow your account to send treatment requests.";
  return "The gateway could not store the request, so nothing was sent. Try again.";
}

/**
 * C2: send a treatment access request through the gateway (`POST /api/access-requests`). A request is
 * not a transaction and gives no access: the patient decides, and only their approval is signed on chain.
 * The clinician picks the patient's registered versions by opaque id (the chain holds no titles).
 */
export function ClinicianRequestPage() {
  const { account, live, base } = useWorkspace();
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const [patientText, setPatientText] = useState("");
  const [touched, setTouched] = useState(false);
  const [versions, setVersions] = useState<Versions>({ kind: "idle" });
  const [picked, setPicked] = useState<Set<Bytes32>>(new Set());
  const [durationId, setDurationId] = useState(EXPIRY_PRESETS[0].id);
  const [send, setSend] = useState<Send>({ phase: "idle" });
  const connected = !USE_MOCK && live;

  const patient = parsePatient(patientText, account);
  const patientAddr = patient.ok ? patient.value : null;
  const patientError = touched && !patient.ok ? patient.error : null;

  const loadVersions = useCallback(async (p: Address) => {
    setVersions({ kind: "loading" });
    try {
      // Only current versions can be shared: retired and corrected (superseded) ones are left out.
      setVersions({ kind: "ready", list: (await listRegisteredVersions(p)).filter((v) => !v.retired && !v.superseded) });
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

  async function copy() {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  }

  function toggle(id: Bytes32) {
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const problems: string[] = [];
  if (!patient.ok) problems.push("a valid patient address");
  if (picked.size === 0) problems.push("at least one record version");
  const canSend = connected && problems.length === 0 && send.phase !== "sending";

  async function submit() {
    setTouched(true);
    if (!canSend || !patientAddr) return;
    setSend({ phase: "sending" });
    try {
      const request = await createTreatmentRequest(patientAddr, [...picked], DAYS[durationId]);
      setSend({ phase: "sent", request });
    } catch (e) {
      setSend({ phase: "failed", message: sendErrorMessage(e) });
    }
  }

  return (
    <>
      <PageHeader
        sources={USE_MOCK ? ["chain", "gateway"] : ["chain", "gateway-live"]}
        title="Request access"
        description="Ask a patient to share selected record versions with you for treatment."
      />

      <section className="panel" aria-labelledby="addr-heading">
        <header className="panel-head">
          <h2 id="addr-heading">Your wallet address</h2>
          <p className="small muted">The patient sees this address on your request, and can also share with it directly.</p>
        </header>
        <div className="addr-box">
          <code className="mono addr-full">{account ?? "Not signed in"}</code>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void copy()} disabled={!account}>
            <Icon name="copy" size={15} /> Copy address
          </button>
        </div>
        <p className="small muted" role="status" aria-live="polite">
          {copied === "done" ? "Address copied." : copied === "failed" ? "Copying is blocked in this browser. Select the address and copy it by hand." : ""}
        </p>
      </section>

      {send.phase === "sent" ? (
        <section className="panel" aria-labelledby="sent-heading" data-request-id={send.request.requestId.toLowerCase()}>
          <header className="panel-head">
            <h2 id="sent-heading">Request sent</h2>
          </header>
          <p className="notice notice-ok" role="status">
            The patient can now see your request. It stays <strong>Pending</strong> until they approve or refuse it. Nothing is shared
            before they approve it on the chain.
          </p>
          <dl className="kv small">
            <dt>Patient</dt>
            <dd className="mono" title={send.request.patient}>{shortHex(send.request.patient, 8, 6)}</dd>
            <dt>Record versions</dt>
            <dd>{send.request.versionIds.length}</dd>
            <dt>Requested access</dt>
            <dd>{send.request.requestedDays} days</dd>
            <dt>Sent</dt>
            <dd>{formatEpoch(send.request.requestedAt)} (chain time)</dd>
          </dl>
          <div className="row-gap">
            <Link className="btn btn-outline btn-sm" to={`${base}/access`}>See your requests</Link>
            <button type="button" className="btn btn-sm" onClick={() => { setSend({ phase: "idle" }); setPicked(new Set()); }}>
              New request
            </button>
          </div>
        </section>
      ) : (
        <form
          className="rq-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {!connected && (
            <p className="notice notice-warn" role="status">
              {USE_MOCK
                ? "This synthetic setup has no gateway, so requests cannot be sent here. Nothing on this page is stored or sent."
                : "Sign in on the local chain to send requests."}
            </p>
          )}
          <section className="panel" aria-labelledby="ar-patient">
            <header className="panel-head">
              <h2 id="ar-patient">Patient</h2>
            </header>
            <div className="field">
              <label htmlFor="ar-patient-input">Patient wallet address</label>
              <div className="field-row">
                <input
                  id="ar-patient-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  className="mono"
                  placeholder="0x…"
                  value={patientText}
                  aria-invalid={patientError ? true : undefined}
                  aria-describedby={`ar-patient-help${patientError ? " ar-patient-err" : ""}`}
                  onChange={(e) => setPatientText(e.target.value)}
                  onBlur={() => setTouched(true)}
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { setPatientText(ANVIL_ACCOUNTS.patient); setTouched(true); }}>
                  Use patient P01
                </button>
              </div>
              <p id="ar-patient-help" className="small muted">
                {patientAddr && recipientName(patientAddr) ? `${recipientName(patientAddr)} (development account).` : "The patient gives you this address. No name or identifier is typed here."}
              </p>
              {patientError && <p id="ar-patient-err" className="error-text small" role="alert">{patientError}</p>}
            </div>
          </section>

          <section className="panel" aria-labelledby="ar-versions">
            <header className="panel-head">
              <div className="row">
                <h2 id="ar-versions">Record versions</h2>
                <SourceChip source="chain" />
              </div>
              <p className="small muted">Current versions this patient registered on the chain. Only opaque identifiers and dates are public; titles and contents are not.</p>
            </header>
            {versions.kind === "idle" && <p className="small muted">Enter a valid patient address first.</p>}
            {versions.kind === "loading" && <Loading label="Reading the patient's registered versions…" />}
            {versions.kind === "unavailable" && (
              <ServiceUnavailable detail="The registered versions could not be read from the chain." onRetry={() => patientAddr && void loadVersions(patientAddr)} />
            )}
            {versions.kind === "ready" && versions.list.length === 0 && (
              <EmptyState title="No current record versions for this patient" detail="This is not an error. Without a registered version there is nothing to request." />
            )}
            {versions.kind === "ready" && versions.list.length > 0 && (
              <fieldset className="pick-list">
                <legend className="sr-only">Choose record versions</legend>
                {versions.list.map((v) => (
                  <label key={v.versionId} className={`pick${picked.has(v.versionId) ? " is-on" : ""}`}>
                    <input type="checkbox" checked={picked.has(v.versionId)} onChange={() => toggle(v.versionId)} value={v.versionId} />
                    <span className="pick-body">
                      <span className="mono pick-title" title={v.versionId}>{shortHex(v.versionId, 12, 10)}</span>
                      <span className="small muted">Registered {formatEpoch(v.registeredAt)}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            {picked.size > 0 && <p className="small" role="status">{picked.size} version{picked.size === 1 ? "" : "s"} selected.</p>}
          </section>

          <section className="panel" aria-labelledby="ar-duration">
            <header className="panel-head">
              <h2 id="ar-duration">Duration and purpose</h2>
            </header>
            <div className="choice-grid choice-3" role="radiogroup" aria-label="Requested duration">
              {EXPIRY_PRESETS.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={durationId === p.id} className={`choice${durationId === p.id ? " is-on" : ""}`} onClick={() => setDurationId(p.id)}>
                  <span className="choice-big">{p.label}</span>
                </button>
              ))}
            </div>
            <p className="small muted">
              Purpose: Treatment. The patient chooses the final duration when approving; it is counted by chain time from their approval.
              A request costs nothing: it is not a transaction.
            </p>
          </section>

          <section className="panel" aria-labelledby="ar-send">
            <header className="panel-head">
              <h2 id="ar-send">Send</h2>
            </header>
            {send.phase === "failed" && <p className="notice notice-error" role="alert">{send.message}</p>}
            <div className="row-gap">
              <button type="submit" className="btn" disabled={!canSend} aria-describedby={problems.length && connected ? "ar-missing" : undefined}>
                {send.phase === "sending" ? "Sending…" : "Send request"}
              </button>
              {connected && problems.length > 0 && <span id="ar-missing" className="small muted">Still needed: {problems.join(", ")}.</span>}
            </div>
          </section>
        </form>
      )}
    </>
  );
}
