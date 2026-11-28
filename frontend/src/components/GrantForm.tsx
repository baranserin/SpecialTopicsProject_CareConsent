import { useState } from "react";
import { getAddress, isAddress } from "ethers";
import { ANVIL_ACCOUNTS } from "../mocks/mockData";
import { EXPIRY_PRESETS, createGrant, readGrant } from "../chain/grants";
import type { TxState } from "../chain/transactions";
import { GRANT_STATUS_LABEL, PURPOSE_LABEL, Purpose, type AccessGrant, type Address, type Bytes32, type GrantStatus } from "../types/models";
import { formatEpoch, shortHex } from "./format";
import { TxProgress } from "./TxProgress";

const CUSTOM = "custom";

const DURATION_HINT: Record<string, string> = {
  "30d": "Good for a treatment course",
  "7d": "A short follow-up",
  "1d": "A single visit",
};

interface GrantFormProps {
  patient: Address;
  scopeCommitment: Bytes32;
  versionCount: number;
  /** Readable names of the items being shared (shown in the review step). */
  itemLabels?: string[];
  /** False when no verified wallet session exists (preview or signed out): the form cannot send. */
  canSign: boolean;
  /** When set (from an access request) the recipient is fixed and step 1 is skipped. */
  fixedRecipient?: Address;
  fixedRecipientLabel?: string;
  onCancel: () => void;
  onCreated: () => void;
}

type Step = 1 | 2 | 3;
const STEP_LABELS = ["Who", "How long", "Confirm"];

/** Three-step sharing wizard: who → how long → review and confirm in MetaMask. */
export function GrantForm({
  patient,
  scopeCommitment,
  versionCount,
  itemLabels,
  canSign,
  fixedRecipient,
  fixedRecipientLabel,
  onCancel,
  onCreated,
}: GrantFormProps) {
  const [step, setStep] = useState<Step>(fixedRecipient ? 2 : 1);
  const [recipientChoice, setRecipientChoice] = useState<string>(fixedRecipient ?? ANVIL_ACCOUNTS.clinician);
  const [customRecipient, setCustomRecipient] = useState("");
  const [expiryId, setExpiryId] = useState(EXPIRY_PRESETS[0].id);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [created, setCreated] = useState<{ grant: AccessGrant; status: GrantStatus } | null>(null);

  const recipientRaw = recipientChoice === CUSTOM ? customRecipient.trim() : recipientChoice;
  const recipientValid = isAddress(recipientRaw);
  const recipient = recipientValid ? (getAddress(recipientRaw) as Address) : null;
  const isSelf = recipient !== null && recipient.toLowerCase() === patient.toLowerCase();
  const recipientError =
    recipientChoice !== CUSTOM || recipientRaw === ""
      ? null
      : !recipientValid
        ? "That does not look like a wallet address (it starts with 0x)."
        : isSelf
          ? "You cannot share with yourself."
          : null;

  const recipientName =
    fixedRecipient && fixedRecipientLabel
      ? fixedRecipientLabel
      : recipientChoice === ANVIL_ACCOUNTS.clinician
        ? "Dr. Clinician"
        : recipient
          ? shortHex(recipient, 6, 4)
          : "the recipient";

  const preset = EXPIRY_PRESETS.find((p) => p.id === expiryId) ?? EXPIRY_PRESETS[0];
  const endDate = new Date(Date.now() + preset.seconds * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const busy = tx.phase === "awaiting-signature" || tx.phase === "pending";
  const canContinueWho = recipient !== null && !isSelf;
  const canSubmit = canSign && canContinueWho && !busy && !created;

  async function submit() {
    if (!recipient) return;
    const result = await createGrant(
      { patient, grantee: recipient, purpose: Purpose.Treatment, scopeCommitment, durationSeconds: preset.seconds },
      setTx,
    );
    // Show the grant as active only once the transaction is confirmed on chain.
    if (result.tx.phase === "confirmed") {
      try {
        const read = await readGrant(result.grantId);
        setCreated({ grant: read.grant, status: read.status });
        onCreated();
      } catch {
        setTx({
          phase: "failed",
          label: "Create grant",
          message: "The grant was confirmed, but it could not be read back from the chain. Refresh and check again.",
        });
      }
    }
  }

  if (created) {
    return (
      <div className="wizard wizard-done" aria-live="polite">
        <div className="success-mark" aria-hidden="true">
          <svg viewBox="0 0 52 52">
            <circle cx="26" cy="26" r="24" />
            <path d="M15 27l8 8 14-16" />
          </svg>
        </div>
        <h3>Shared!</h3>
        <p>
          {recipientName} can now see {versionCount} {versionCount === 1 ? "item" : "items"} until{" "}
          <strong>{formatEpoch(created.grant.expiresAt)}</strong>.
        </p>
        <p className="small muted">You can stop sharing at any time from the “Shared with others” tab.</p>
        <details className="tech">
          <summary>Technical details</summary>
          <dl className="kv small">
            <dt>Status</dt>
            <dd>{GRANT_STATUS_LABEL[created.status]}</dd>
            <dt>Purpose</dt>
            <dd>{PURPOSE_LABEL[created.grant.purpose]}</dd>
            <dt>Grant ID</dt>
            <dd className="mono" title={created.grant.grantId}>{shortHex(created.grant.grantId, 10, 8)}</dd>
          </dl>
        </details>
        <TxProgress state={tx} />
        <button type="button" className="btn" onClick={onCancel}>
          Done
        </button>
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
              <span className="avatar" aria-hidden="true">DC</span>
              <strong>Dr. Clinician</strong>
              <span className="small muted">For treatment · {shortHex(ANVIL_ACCOUNTS.clinician, 6, 4)}</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={recipientChoice === CUSTOM}
              className={`choice${recipientChoice === CUSTOM ? " is-on" : ""}`}
              onClick={() => setRecipientChoice(CUSTOM)}
            >
              <span className="avatar avatar-plus" aria-hidden="true">+</span>
              <strong>Someone else</strong>
              <span className="small muted">Paste their wallet address</span>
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
                aria-invalid={recipientError !== null}
                value={customRecipient}
                onChange={(e) => setCustomRecipient(e.target.value)}
              />
              {recipientError && <p className="small error-text" role="alert">{recipientError}</p>}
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
          <p className="small muted">
            Access ends around <strong>{endDate}</strong>. You can end it earlier whenever you like.
          </p>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="wz-review">
          <h3 id="wz-review">Check and confirm</h3>
          <p className="review-sentence">
            <strong>{recipientName}</strong> will be able to see <strong>{versionCount}</strong>{" "}
            {versionCount === 1 ? "item" : "items"} for <strong>{preset.label}</strong>.
          </p>
          {itemLabels && itemLabels.length > 0 && (
            <ul className="review-items">
              {itemLabels.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}
          <ul className="reassure small">
            <li>Only these items, nothing else.</li>
            <li>You can stop sharing at any time.</li>
            <li>Nothing is shared until you approve in MetaMask.</li>
          </ul>
          <details className="tech">
            <summary>Technical details</summary>
            <dl className="kv small">
              <dt>Purpose</dt>
              <dd>{PURPOSE_LABEL[Purpose.Treatment]}</dd>
              <dt>Scope commitment</dt>
              <dd className="mono" title={scopeCommitment}>{shortHex(scopeCommitment, 10, 8)}</dd>
            </dl>
          </details>
          {!canSign && (
            <p className="banner banner-warn" role="status">
              This is a preview. Connect MetaMask and sign in as the patient (Anvil account #2) to really share.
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
            {busy ? "Waiting for MetaMask…" : "Confirm in MetaMask"}
          </button>
        )}
      </div>
    </div>
  );
}
