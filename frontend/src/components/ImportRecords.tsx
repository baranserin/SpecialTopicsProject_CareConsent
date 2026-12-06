/**
 * Import a synthetic FHIR R4 bundle through the gateway, or a correction of one version, then register
 * each stored version on chain with the patient's wallet (S1, S2, S11; FR-03…FR-08, FR-15).
 *
 * The gateway validates (R01–R13, SHACL), encrypts and pins; nothing is stored for a rejected bundle.
 * A stored version stays "pending" and is never released until the wallet registers it.
 *
 * Resume mode (`resume`): opens directly on the list of versions the gateway still reports as pending,
 * so an interrupted registration continues later without importing the bundle again.
 */
import { useRef, useState } from "react";
import {
  AccessDeniedError,
  GatewayAuthError,
  IntegrityError,
  ServiceUnavailableError,
  ValidationError,
  type FieldError,
} from "../api/gateway";
import { checkRegistration, importBundle, importCorrection, readBundle, type ImportedVersion } from "../api/records";
import { registerVersion } from "../chain/registry";
import type { TxState } from "../chain/transactions";
import type { Address, Bytes32 } from "../types/models";
import { RESOURCE_LABEL, shortHex } from "./format";
import { Modal } from "./Modal";
import { TxProgress } from "./TxProgress";

type RowState = "waiting" | "signing" | "registered" | "checked" | "mismatch" | "failed";

interface Row {
  v: ImportedVersion;
  /** What the row shows: the fixture resource after an import, the record title when resuming. */
  label: string;
  state: RowState;
}

/** A version the gateway stores but the chain does not have yet, for resume mode. */
export interface PendingVersion {
  v: ImportedVersion;
  label: string;
}

type Stage =
  | { kind: "input" }
  | { kind: "sending" }
  | { kind: "rejected"; message: string; errors: FieldError[] }
  | { kind: "failed"; message: string }
  | { kind: "stored"; rows: Row[] };

/** Fixed, safe text for each failure. Server text is never shown, only rule and field names. */
export function describeImportError(e: unknown): { message: string; errors: FieldError[] } {
  if (e instanceof ValidationError) {
    return e.errors.length
      ? { message: "The bundle failed import validation. Nothing was stored.", errors: e.errors }
      : { message: "The gateway did not accept this bundle (it needs exactly one Patient and at least one supported clinical record). Nothing was stored.", errors: [] };
  }
  if (e instanceof AccessDeniedError) return { message: "This bundle belongs to another patient, or this version is not yours. Nothing was stored.", errors: [] };
  if (e instanceof GatewayAuthError) return { message: "Your gateway session ended. Sign in again, then retry the import.", errors: [] };
  if (e instanceof IntegrityError) return { message: "Stored data failed its integrity check. Nothing was stored.", errors: [] };
  if (e instanceof ServiceUnavailableError) return { message: `${e.message} Nothing was stored; you can safely try again.`, errors: [] };
  return { message: "The import could not be completed. Nothing was stored; you can safely try again.", errors: [] };
}

interface ImportRecordsProps {
  owner: Address;
  /** Why signing is impossible right now (wrong network, ...); null when possible. */
  signBlock: string | null;
  /** Correction mode: the version being corrected. */
  correcting?: { versionId: Bytes32; title: string; resourceType: ImportedVersion["resourceType"] };
  /** Resume mode: register these pending versions; nothing is imported. */
  resume?: PendingVersion[];
  onClose: () => void;
  /** Called after anything was stored, so the record list reloads. */
  onChanged: () => void;
}

export function ImportRecords({ owner, signBlock, correcting, resume, onClose, onChanged }: ImportRecordsProps) {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>(() =>
    resume ? { kind: "stored", rows: resume.map(({ v, label }) => ({ v, label, state: "waiting" })) } : { kind: "input" },
  );
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [running, setRunning] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const title = resume ? "Register pending records" : correcting ? `Correct "${correcting.title}"` : "Import health records";

  const onFile = async (file: File | undefined) => {
    setInputError(null);
    if (!file) return;
    if (file.size > 2_000_000) {
      setInputError("This file is larger than 2 MB. Choose a single synthetic patient bundle.");
      return;
    }
    setFileName(file.name);
    setText(await file.text());
  };

  const send = async () => {
    const parsed = readBundle(text);
    if ("error" in parsed) {
      setInputError(parsed.error);
      return;
    }
    setInputError(null);
    setStage({ kind: "sending" });
    try {
      const stored = correcting ? [await importCorrection(correcting.versionId, parsed.bundle)] : await importBundle(parsed.bundle);
      setStage({ kind: "stored", rows: stored.map((v) => ({ v, label: v.sourceResource, state: "waiting" })) });
      onChanged();
    } catch (e) {
      const d = describeImportError(e);
      setStage(e instanceof ValidationError || e instanceof AccessDeniedError ? { kind: "rejected", ...d } : { kind: "failed", message: d.message });
    }
  };

  const setRow = (versionId: Bytes32, state: RowState) =>
    setStage((s) => (s.kind === "stored" ? { kind: "stored", rows: s.rows.map((r) => (r.v.versionId === versionId ? { ...r, state } : r)) } : s));

  /**
   * Registers the waiting versions one by one, one MetaMask confirmation each; stops at the first one
   * that is not confirmed, so the rest can be continued later. A version the chain already has (another
   * tab, or a confirmation that arrived after an interruption) is not sent again: the gateway's check
   * is read first and its owner and digest comparison is shown instead.
   */
  const registerAll = async () => {
    if (stage.kind !== "stored") return;
    setRunning(true);
    try {
      for (const row of stage.rows) {
        if (row.state !== "waiting" && row.state !== "failed") continue;
        const before = await checkRegistration(row.v.versionId).catch(() => null);
        if (before?.registered) {
          setRow(row.v.versionId, before.ownerMatches && before.digestMatches ? "checked" : "mismatch");
          continue;
        }
        setRow(row.v.versionId, "signing");
        const result = await registerVersion(row.v, owner, setTx);
        if (result.phase !== "confirmed") {
          setRow(row.v.versionId, "failed");
          return;
        }
        setRow(row.v.versionId, "registered");
        try {
          const c = await checkRegistration(row.v.versionId);
          setRow(row.v.versionId, c.registered && c.ownerMatches && c.digestMatches ? "checked" : "mismatch");
        } catch {
          // Registered on chain; the gateway's cross-check could not be read now. The list shows its state.
        }
      }
    } finally {
      setRunning(false);
      onChanged();
    }
  };

  const rows = stage.kind === "stored" ? stage.rows : [];
  const left = rows.filter((r) => r.state === "waiting" || r.state === "failed").length;
  const busy = stage.kind === "sending" || running;

  return (
    <Modal title={title} onClose={onClose} locked={busy}>
      <h3>{title}</h3>
      {(stage.kind === "input" || stage.kind === "rejected" || stage.kind === "failed") && (
        <div className="stack">
          <p className="small muted">
            {correcting
              ? `Choose a FHIR R4 Bundle with your Patient and exactly one ${RESOURCE_LABEL[correcting.resourceType]}. It becomes a new version; the earlier one stays unchanged, and existing permissions do not include the correction.`
              : "Choose a synthetic FHIR R4 Bundle (one Patient and its Condition, MedicationStatement, AllergyIntolerance or Observation records). The gateway checks it before anything is stored."}
          </p>
          <div className="field">
            <label htmlFor="import-file">Bundle file (.json)</label>
            <input id="import-file" ref={fileRef} type="file" accept=".json,application/json,application/fhir+json" onChange={(e) => void onFile(e.target.files?.[0])} />
            {fileName && <span className="small muted">Loaded {fileName}</span>}
          </div>
          <div className="field">
            <label htmlFor="import-text">Or paste the bundle</label>
            <textarea id="import-text" className="mono small" rows={6} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {inputError && (
            <p className="notice notice-error" role="alert">
              {inputError}
            </p>
          )}
          {stage.kind === "rejected" && (
            <div className="notice notice-error" role="alert">
              <p>{stage.message}</p>
              {stage.errors.length > 0 && (
                <ul className="plain-list import-errors">
                  {stage.errors.map((e, i) => (
                    <li key={i}>
                      <strong>{e.rule}</strong> · <span className="mono">{e.field}</span>
                      {e.message && ` · ${e.message}`}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {stage.kind === "failed" && (
            <p className="notice notice-error" role="alert">
              {stage.message}
            </p>
          )}
          <div className="wizard-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn" disabled={!text.trim()} onClick={() => void send()}>
              {correcting ? "Check and store correction" : "Check and import"}
            </button>
          </div>
        </div>
      )}

      {stage.kind === "sending" && (
        <p className="notice notice-info" role="status">
          The gateway is validating, encrypting and storing the records…
        </p>
      )}

      {stage.kind === "stored" && (
        <div className="stack">
          {resume ? (
            <p className="notice notice-info" role="status">
              The gateway stores {rows.length} encrypted {rows.length === 1 ? "version" : "versions"} that{" "}
              {rows.length === 1 ? "is" : "are"} not registered on the chain yet. A pending version is never shared. Versions
              already on the chain are skipped, and you can stop and continue later.
            </p>
          ) : (
            <p className="notice notice-ok" role="status">
              The gateway stored {rows.length} encrypted {rows.length === 1 ? "version" : "versions"}. Each one stays
              <strong> pending</strong> and is never shared until your wallet registers it on the chain.
            </p>
          )}
          <ul className="item-list import-rows">
            {rows.map(({ v, label, state }) => (
              <li key={v.versionId} className="item">
                <div className="item-head">
                  <strong>{RESOURCE_LABEL[v.resourceType]}</strong>
                  <span className={`badge ${ROW_BADGE[state]}`}>{ROW_LABEL[state]}</span>
                </div>
                <span className="small muted">
                  {label} · ID <span className="mono" title={v.versionId}>{shortHex(v.versionId)}</span>
                  {v.replacesVersionId !== ZERO && (
                    <>
                      {" "}· corrects <span className="mono" title={v.replacesVersionId}>{shortHex(v.replacesVersionId)}</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {tx.phase !== "idle" && <TxProgress state={tx} />}
          {signBlock && left > 0 && (
            <p className="notice notice-warn" role="status">
              {signBlock}
            </p>
          )}
          <div className="wizard-actions">
            <button type="button" className="btn btn-outline" disabled={running} onClick={onClose}>
              {left > 0 ? "Register later" : "Close"}
            </button>
            {left > 0 && (
              <button type="button" className="btn" disabled={running || signBlock !== null} onClick={() => void registerAll()}>
                {running ? "Registering…" : `Register ${left} on chain with MetaMask`}
              </button>
            )}
          </div>
          {left > 0 && (
            <p className="small muted">
              One MetaMask confirmation per version. Only the encrypted record's digest and an opaque ID go on the chain, never
              clinical text.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

const ZERO = `0x${"0".repeat(64)}`;

const ROW_LABEL: Record<RowState, string> = {
  waiting: "Pending registration",
  signing: "Registering…",
  registered: "Registered on chain",
  checked: "Registered · gateway check matches",
  mismatch: "Registered · gateway check differs",
  failed: "Not registered",
};

const ROW_BADGE: Record<RowState, string> = {
  waiting: "badge-warn",
  signing: "badge-neutral",
  registered: "badge-ok",
  checked: "badge-ok",
  mismatch: "badge-bad",
  failed: "badge-bad",
};
