import {
  isSelectable,
  versionLifecycle,
  type HealthRecord,
  type HealthRecordVersion,
  type RegistrationState,
  type VersionLifecycle,
} from "../types/models";
import { RESOURCE_LABEL, formatDate, shortHex } from "./format";

interface VersionPanelProps {
  record: HealthRecord;
  selected: ReadonlySet<string>;
  onToggle: (versionId: string) => void;
  /** Gateway records only: register a pending version, or import a correction of a registered one. */
  actions?: {
    disabledReason: string | null;
    onRegister: (v: HealthRecordVersion) => void;
    onCorrect: (v: HealthRecordVersion) => void;
  };
}

const REGISTRATION_TEXT: Record<RegistrationState, string> = {
  registered: "Registered on the chain · digest verified by the gateway",
  pending: "Stored encrypted by the gateway · not registered on the chain yet, so it cannot be shared",
  mismatch: "Chain registration does not match the gateway's copy (other owner or digest) · cannot be shared",
  "integrity-failure": "Stored bytes failed verification · nothing from this version is shown or shared",
};

const LIFECYCLE_LABEL: Record<VersionLifecycle, string> = {
  current: "Current",
  superseded: "Superseded",
  retired: "Retired",
};

export function VersionPanel({ record, selected, onToggle, actions }: VersionPanelProps) {
  // Newest first for reading; version numbers still count from the original.
  const ordered = record.versions.map((v, i) => ({ v, n: i + 1 })).reverse();

  return (
    <section className="panel" aria-labelledby="version-heading">
      <header className="panel-head">
        <span className={`chip chip-${record.resourceType}`}>{RESOURCE_LABEL[record.resourceType]}</span>
        <h2 id="version-heading">{record.title}</h2>
        <p className="muted small">
          Tick the versions you want to share. A correction is saved as a new version, so choose the one you mean.
        </p>
      </header>

      <ul className="version-list">
        {ordered.map(({ v, n }) => {
          const lifecycle = versionLifecycle(v, record);
          const selectable = isSelectable(v);
          const checked = selected.has(v.versionId);
          const inputId = `ver-${v.versionId}`;
          return (
            <li key={v.versionId} className={`version-item${checked ? " is-checked" : ""}${selectable ? "" : " is-disabled"}`}>
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                disabled={!selectable}
                onChange={() => onToggle(v.versionId)}
              />
              <label htmlFor={inputId} className="version-body">
                <span className="version-top">
                  <strong>Version {n}</strong>
                  <span className={`badge badge-${lifecycle}`}>{LIFECYCLE_LABEL[lifecycle]}</span>
                  <span className="muted small">{v.status}</span>
                </span>
                {v.summary ? <span className="version-summary">{v.summary}</span> : null}
                <span className="version-meta muted small">
                  {v.registration === undefined || v.registration === "registered" ? `Recorded ${formatDate(v.recordedAt)} · ` : ""}
                  {v.source}
                </span>
                <span className={`version-meta small${v.registration && v.registration !== "registered" ? " reg-warn" : " muted"}`}>
                  {v.registration === undefined ? "Synthetic data · not registered on the chain" : REGISTRATION_TEXT[v.registration]} · ID{" "}
                  <span className="mono" title={v.versionId}>{shortHex(v.versionId)}</span>
                </span>
                {lifecycle === "superseded" && (
                  <span className="note small">
                    A later correction exists. Sharing this version does not include the correction.
                  </span>
                )}
                {lifecycle === "retired" && (
                  <span className="note small">
                    Retired versions cannot be added to new sharing. The earlier on-chain commitment is kept.
                  </span>
                )}
              </label>
              {actions && v.registration === "pending" && (
                <button
                  type="button"
                  className="btn btn-sm version-action"
                  disabled={actions.disabledReason !== null}
                  title={actions.disabledReason ?? undefined}
                  onClick={() => actions.onRegister(v)}
                >
                  Register
                </button>
              )}
              {actions && v.registration === "registered" && lifecycle === "current" && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm version-action"
                  disabled={actions.disabledReason !== null}
                  title={actions.disabledReason ?? undefined}
                  onClick={() => actions.onCorrect(v)}
                >
                  Correct
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
