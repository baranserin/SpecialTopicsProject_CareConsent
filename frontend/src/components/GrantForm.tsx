import { useEffect, useState, type ReactNode } from "react";
import { getAddress, isAddress } from "ethers";
import { ANVIL_ACCOUNTS } from "../mocks/mockData";
import { USE_MOCK } from "../api/records";
import { registerScope, scopeErrorMessage } from "../api/scopes";
import { EXPIRY_PRESETS, createGrant, readGrant, readNextBlockTime } from "../chain/grants";
import type { TxState } from "../chain/transactions";
import { PURPOSE_LABEL, Purpose, type Address, type Bytes32 } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { Icon } from "./icons";
import { TxProgress } from "./TxProgress";

const CUSTOM = "custom";

const DURATION_HINT: Record<string, string> = {
  "30d": "A treatment course",
  "7d": "A short follow-up",
  "1d": "A single visit",
};

interface GrantFormProps {
  patient: Address;
  scopeCommitment: Bytes32;
  /** The versions behind `scopeCommitment`; registered with the gateway before the wallet signs (IR-02). */
  versionIds: Bytes32[];
  versionCount: number;
  /** Readable names of the record versions being shared. */
  itemLabels: string[];
  /** Why signing is currently impossible (preview, wrong network, signed out); null when it is possible. */
  signBlock: string | null;
  /** When set (from an access request) the recipient is fixed and step 1 is skipped. */
  fixedRecipient?: Address;
  fixedRecipientLabel?: string;
  onBusyChange?: (busy: boolean) => void;
  /** Reports where the patient is, so the page-level step guide stays in sync with this dialog. */
  onProgress?: (p: "choose" | "review" | "done") => void;
  onCancel: () => void;
  /** Called once the grant is confirmed on chain and read back. */
  onCreated: (grantId: Bytes32) => void;
  /** Shown on the confirmation screen above its button (for example the link to a request). */
  doneNote?: ReactNode;
}

type Step = 1 | 2 | 3;
type ScopeState = { phase: "idle" | "registering" | "registered" } | { phase: "failed"; message: string };

const STEP_LABELS = ["Who", "How long", "Confirm"];

/** Treatment-sharing wizard: who → how long → review and confirm in MetaMask. */
export function GrantForm({
  patient,
  scopeCommitment,
  versionIds,
  versionCount,
  itemLabels,
  signBlock,
  fixedRecipient,
  fixedRecipientLabel,
  onBusyChange,
  onProgress,
  onCancel,
  onCreated,
  doneNote,
}: GrantFormProps) {
  const [step, setStep] = useState<Step>(fixedRecipient ? 2 : 1);
  const [recipientChoice, setRecipientChoice] = useState<string>(fixedRecipient ?? ANVIL_ACCOUNTS.clinician);
  const [customRecipient, setCustomRecipient] = useState("");
  const [expiryId, setExpiryId] = useState(EXPIRY_PRESETS[0].id);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [scope, setScope] = useState<ScopeState>({ phase: "idle" });
  const [doneGrant, setDoneGrant] = useState<{ id: Bytes32; expiresAt: number } | null>(null);
  const [chainNow, setChainNow] = useState<number | null>(null);

  const canSign = signBlock === null;
  const busy = tx.phase === "awaiting-signature" || tx.phase === "pending" || scope.phase === "registering";
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);
  useEffect(() => {
    onProgress?.(doneGrant ? "done" : step === 3 ? "review" : "choose");
  }, [step, doneGrant, onProgress]);

  // Expiry is decided by chain time, so read it for an exact date (not available in preview).
  useEffect(() => {
    if (!canSign) {
      setChainNow(null);
      return;
    }
    let cancelled = false;
    readNextBlockTime().then(
      (t) => !cancelled && setChainNow(t),
      () => !cancelled && setChainNow(null),
    );
    return () => {
      cancelled = true;
    };
  }, [canSign]);

  const recipientRaw = recipientChoice === CUSTOM ? customRecipient.trim() : recipientChoice;
  const recipientValid = isAddress(recipientRaw);
  const recipient = recipientValid ? (getAddress(recipientRaw) as Address) : null;
  const isSelf = recipient !== null && recipient.toLowerCase() === patient.toLowerCase();
  const recipientError =
    recipientChoice !== CUSTOM || recipientRaw === ""
      ? null
      : !recipientValid
        ? "That is not a valid wallet address (it starts with 0x and has 42 characters)."
        : isSelf
          ? "You cannot share with yourself."
          : null;

  const recipientName =
    fixedRecipient && fixedRecipientLabel
      ? fixedRecipientLabel
      : recipientChoice === ANVIL_ACCOUNTS.clinician
        ? "Dr. Clinician"
        : "Selected recipient";

  const preset = EXPIRY_PRESETS.find((p) => p.id === expiryId) ?? EXPIRY_PRESETS[0];
  const expiryText =
    chainNow !== null
      ? `${formatEpoch(chainNow + preset.seconds)} (chain time)`
      : `about ${new Date(Date.now() + preset.seconds * 1000).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })} (exact time is set by the chain)`;
  const canContinueWho = recipient !== null && !isSelf;
  const canSubmit = canSign && canContinueWho && !busy;

  async function submit() {
    if (!recipient) return;
    // IR-02: the gateway must hold the list before the grant exists. Registering again is harmless.
    if (!USE_MOCK && scope.phase !== "registered") {
      setScope({ phase: "registering" });
      try {
        await registerScope(patient, versionIds);
        setScope({ phase: "registered" });
      } catch (e) {
        setScope({ phase: "failed", message: scopeErrorMessage(e) });
        return;
      }
    }
    const result = await createGrant(
      { patient, grantee: recipient, purpose: Purpose.Treatment, scopeCommitment, durationSeconds: preset.seconds },
      setTx,
    );
    // Show the grant as active only once the transaction is confirmed on chain.
    if (result.tx.phase === "confirmed") {
      try {
        const read = await readGrant(result.grantId);
        setDoneGrant({ id: result.grantId, expiresAt: read.grant.expiresAt });
        onCreated(result.grantId);
      } catch {
        setTx({
          phase: "failed",
          label: "Create grant",
          message: "The permission was confirmed, but it could not be read back. Open “Shared with others” and refresh.",
        });
      }
    }
  }

  const summary = (
    <dl className="summary">
      <div>
        <dt>Recipient</dt>
        <dd>
          <strong>{recipientName}</strong>
          {recipient && <span className="mono muted" title={recipient}> {shortHex(recipient, 8, 6)}</span>}
        </dd>
      </div>
      <div>
        <dt>Purpose</dt>
        <dd>
          <strong>{PURPOSE_LABEL[Purpose.Treatment]}</strong>
          <span className="small muted"> · medical care of the patient. Research needs a separate approval.</span>
        </dd>
      </div>
      <div>
        <dt>Record versions ({versionCount})</dt>
        <dd>
          <ul className="plain-list">
            {itemLabels.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </dd>
      </div>
      <div>
        <dt>Access ends</dt>
        <dd>
          {doneGrant ? <strong>{formatEpoch(doneGrant.expiresAt)} (chain time)</strong> : <strong>{expiryText}</strong>}
        </dd>
      </div>
    </dl>
  );

  if (doneGrant) {
    return (
      <div className="wizard" aria-live="polite">
        <div className="done-head">
          <span className="done-icon" aria-hidden="true"><Icon name="check" size={20} /></span>
          <div>
            <h3>Permission created</h3>
            <p className="small muted" role="status">Confirmed on the chain.</p>
          </div>
        </div>
        {summary}
        <p className="small muted">
          {USE_MOCK
            ? "Synthetic setup: no gateway holds this list of versions, so nothing can be released under it here."
            : "The gateway holds exactly this list of versions (registered before you signed), so it can release only these, for this purpose, until the end date."}{" "}
          You can end it at any time under “Shared with others”.
        </p>
        {doneNote}
        <details className="tech">
          <summary>Technical details</summary>
          <dl className="kv small">
            <dt>Grant ID</dt>
            <dd className="mono" title={doneGrant.id}>{shortHex(doneGrant.id, 12, 10)}</dd>
            <dt>Scope commitment</dt>
            <dd className="mono" title={scopeCommitment}>{shortHex(scopeCommitment, 12, 10)}</dd>
          </dl>
        </details>
        <div className="wizard-actions">
          <span />
          <button type="button" className="btn" onClick={onCancel}>
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="wizard">
      <ol className="wizard-steps" aria-label="Progress">
        {STEP_LABELS.map((label, i) => {
          const n = (i + 1) as Step;
          if (fixedRecipient && n === 1) return null;
          return (
            <li key={label} className={step === n ? "is-now" : step > n ? "is-done" : ""} aria-current={step === n ? "step" : undefined}>
              <span className="wizard-dot">{step > n ? "✓" : n - (fixedRecipient ? 1 : 0)}</span>
              {label}
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <section aria-labelledby="wz-who">
          <h3 id="wz-who">Who do you want to share with?</h3>
          <div className="choice-grid" role="radiogroup" aria-label="Recipient">
            <button
              type="button"
              role="radio"
              aria-checked={recipientChoice === ANVIL_ACCOUNTS.clinician}
              className={`choice${recipientChoice === ANVIL_ACCOUNTS.clinician ? " is-on" : ""}`}
              onClick={() => setRecipientChoice(ANVIL_ACCOUNTS.clinician)}
            >
              <strong>Dr. Clinician</strong>
              <span className="small muted">Treatment · {shortHex(ANVIL_ACCOUNTS.clinician, 6, 4)}</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={recipientChoice === CUSTOM}
              className={`choice${recipientChoice === CUSTOM ? " is-on" : ""}`}
              onClick={() => setRecipientChoice(CUSTOM)}
            >
              <strong>Another wallet</strong>
              <span className="small muted">Paste a wallet address</span>
            </button>
          </div>
          {recipientChoice === CUSTOM && (
            <div className="field">
              <label htmlFor="wz-addr">Wallet address</label>
              <input
                id="wz-addr"
                type="text"
                className="mono"
                placeholder="0x…"
                autoComplete="off"
                aria-invalid={recipientError !== null}
                aria-describedby={recipientError ? "wz-addr-err" : undefined}
                value={customRecipient}
                onChange={(e) => setCustomRecipient(e.target.value)}
              />
              {recipientError && (
                <p id="wz-addr-err" className="small error-text" role="alert">
                  {recipientError}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="wz-when">
          <h3 id="wz-when">For how long?</h3>
          <div className="choice-grid choice-3" role="radiogroup" aria-label="Duration">
            {EXPIRY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={expiryId === p.id}
                className={`choice${expiryId === p.id ? " is-on" : ""}`}
                onClick={() => setExpiryId(p.id)}
              >
                <span className="choice-big">{p.label}</span>
                <span className="small muted">{DURATION_HINT[p.id]}</span>
              </button>
            ))}
          </div>
          <div className="expiry-callout" role="status">
            <span className="expiry-label">Access ends</span>
            <span className="expiry-value">{expiryText}</span>
            <span className="small muted">You can end it earlier whenever you like.</span>
          </div>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="wz-review">
          <h3 id="wz-review">Check and confirm</h3>
          {summary}
          <ul className="reassure small">
            <li>Only these record versions, nothing else.</li>
            <li>Only this recipient and this purpose.</li>
            <li>Nothing is shared until you approve in MetaMask.</li>
          </ul>
          <details className="tech">
            <summary>Technical details</summary>
            <dl className="kv small">
              <dt>Scope commitment</dt>
              <dd className="mono" title={scopeCommitment}>{shortHex(scopeCommitment, 12, 10)}</dd>
            </dl>
          </details>
          {signBlock && (
            <p className="notice notice-warn" role="status">
              {signBlock}
            </p>
          )}
          {scope.phase === "registering" && (
            <p className="notice notice-info" role="status">
              Registering the list of versions with the gateway. MetaMask opens next.
            </p>
          )}
          {scope.phase === "failed" && (
            <p className="notice notice-error" role="alert">
              {scope.message}
            </p>
          )}
          <TxProgress state={tx} />
        </section>
      )}

      <div className="wizard-actions">
        {step === (fixedRecipient ? 2 : 1) ? (
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        ) : (
          <button type="button" className="btn btn-outline" onClick={() => setStep((s) => (s - 1) as Step)} disabled={busy}>
            Back
          </button>
        )}
        {step < 3 ? (
          <button
            type="button"
            className="btn"
            onClick={() => setStep((s) => (s + 1) as Step)}
            disabled={step === 1 && !canContinueWho}
          >
            Continue
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => void submit()} disabled={!canSubmit}>
            {busy ? "Waiting…" : scope.phase === "failed" || (tx.phase !== "idle" && tx.phase !== "confirmed") ? "Try again" : "Confirm in MetaMask"}
          </button>
        )}
      </div>
    </div>
  );
}
