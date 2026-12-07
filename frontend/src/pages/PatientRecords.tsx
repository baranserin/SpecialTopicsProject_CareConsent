import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { USE_MOCK, ServiceUnavailableError, loadPatientRecords, type MockScenario } from "../api/records";
import { AccessDeniedError, GatewayAuthError, IntegrityError } from "../api/gateway";
import { checkRegistration } from "../api/records";
import { registerVersion } from "../chain/registry";
import type { TxState } from "../chain/transactions";
import type { Address, FhirResourceType, HealthRecord, HealthRecordVersion } from "../types/models";
import { ImportRecords, type PendingVersion } from "../components/ImportRecords";
import { Modal } from "../components/Modal";
import { TxProgress } from "../components/TxProgress";
import { AccessDenied, EmptyState, Loading, ServiceUnavailable } from "../components/StatusMessage";
import { RecordList } from "../components/RecordList";
import { VersionPanel } from "../components/VersionPanel";
import { SelectionSummary } from "../components/SelectionSummary";
import { HowItWorks } from "../components/HowItWorks";
import { RESOURCE_LABEL } from "../components/format";
import { Icon } from "../components/icons";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; records: HealthRecord[] }
  | { kind: "unavailable"; detail: string }
  | { kind: "denied" }
  | { kind: "signed-out" };

/** Open dialog: import a bundle, correct one version, register one or all pending versions. */
type Dialog =
  | { kind: "import" }
  | { kind: "register-pending"; pending: PendingVersion[] }
  | { kind: "correct"; record: HealthRecord; version: HealthRecordVersion }
  | { kind: "register"; version: HealthRecordVersion };

const SCENARIOS: { value: MockScenario; label: string }[] = [
  { value: "normal", label: "Records" },
  { value: "empty", label: "Empty" },
  { value: "unavailable", label: "Service error" },
];

const CATEGORIES: FhirResourceType[] = ["Condition", "MedicationStatement", "AllergyIntolerance", "Observation"];

function initialScenario(): MockScenario {
  const v = new URLSearchParams(window.location.search).get("demo");
  return v === "empty" || v === "unavailable" ? v : "normal";
}

interface PatientRecordsProps {
  /** Owner address used for the scope commitment. */
  patientAddress: Address;
  /** Why signing is impossible right now (preview, wrong network, ...); null when possible. */
  signBlock: string | null;
  onGrantCreated?: () => void;
}

/** Record list with search and category filter, version selection and the sharing flow. */
export function PatientRecords({ patientAddress, signBlock, onGrantCreated }: PatientRecordsProps) {
  const [scenario, setScenario] = useState<MockScenario>(initialScenario);
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  // Where the patient is inside the sharing dialog (null = closed); keeps the step guide in sync.
  const [dialog, setDialog] = useState<null | "choose" | "review" | "done">(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FhirResourceType | "all">("all");
  const [open, setOpen] = useState<Dialog | null>(null);
  const step: 1 | 2 | 3 | 4 =
    dialog === "done" ? 4 : dialog === "review" ? 3 : dialog === "choose" || selected.size > 0 ? 2 : 1;

  // Only the latest request may update the page; an older, slower answer is ignored.
  const requestSeq = useRef(0);
  const fetchRecords = useCallback(async (s: MockScenario) => {
    const seq = ++requestSeq.current;
    setLoad({ kind: "loading" });
    try {
      const records = await loadPatientRecords(s);
      if (seq !== requestSeq.current) return;
      setLoad({ kind: "ready", records });
      setActiveKey((prev) => (prev && records.some((r) => r.recordKey === prev) ? prev : records[0]?.recordKey ?? null));
    } catch (e) {
      if (seq !== requestSeq.current) return;
      if (e instanceof GatewayAuthError) {
        setLoad({ kind: "signed-out" });
        return;
      }
      // Denied is not unavailable, and neither is empty (FR-27, NFR-16).
      if (e instanceof AccessDeniedError) {
        setLoad({ kind: "denied" });
        return;
      }
      const detail =
        e instanceof IntegrityError || e instanceof ServiceUnavailableError
          ? e.message
          : "An unexpected error occurred while loading records.";
      setLoad({ kind: "unavailable", detail });
    }
  }, []);

  useEffect(() => {
    setSelected(new Set());
    void fetchRecords(scenario);
  }, [scenario, fetchRecords]);

  const records = useMemo(() => (load.kind === "ready" ? load.records : []), [load]);

  const countByCategory = useMemo(() => {
    const c = new Map<FhirResourceType, number>();
    for (const r of records) c.set(r.resourceType, (c.get(r.resourceType) ?? 0) + 1);
    return c;
  }, [records]);

  // Filtering only changes what is listed; the selection of versions is kept across filters.
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (category !== "all" && r.resourceType !== category) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        RESOURCE_LABEL[r.resourceType].toLowerCase().includes(q) ||
        r.versions.some((v) => v.summary.toLowerCase().includes(q) || v.source.toLowerCase().includes(q))
      );
    });
  }, [records, query, category]);

  const activeRecord = visible.find((r) => r.recordKey === activeKey) ?? visible[0] ?? null;

  const selectedCountByRecord = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of records) {
      const n = r.versions.filter((v) => selected.has(v.versionId)).length;
      if (n > 0) counts.set(r.recordKey, n);
    }
    return counts;
  }, [records, selected]);

  const hiddenSelected = useMemo(() => {
    const shown = new Set<string>(visible.flatMap((r) => r.versions.map((v) => v.versionId)));
    return [...selected].filter((id) => !shown.has(id)).length;
  }, [visible, selected]);

  const toggle = (versionId: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(versionId)) next.delete(versionId);
      else next.add(versionId);
      return next;
    });

  const filtering = query.trim() !== "" || category !== "all";
  const reload = () => void fetchRecords(scenario);
  // Import and correction exist only with the gateway (VITE_USE_MOCK=false).
  const gateway = !USE_MOCK;
  // Versions the gateway stores that the chain does not have yet, in list order. Registering them is
  // the same step as after an import, so an interrupted registration continues without a new import.
  const pending = useMemo<PendingVersion[]>(
    () =>
      records.flatMap((r) =>
        r.versions
          .filter((v) => v.registration === "pending")
          .map((v) => ({
            v: { versionId: v.versionId, ciphertextDigest: v.ciphertextDigest, replacesVersionId: v.replacesVersionId, resourceType: v.resourceType, sourceResource: r.title },
            label: r.title,
          })),
      ),
    [records],
  );
  const importButton = gateway && (
    <span className="records-buttons">
      {pending.length > 0 && (
        <button
          type="button"
          className="btn btn-outline"
          disabled={signBlock !== null}
          title={signBlock ?? undefined}
          onClick={() => setOpen({ kind: "register-pending", pending })}
        >
          Register pending records ({pending.length})
        </button>
      )}
      <button type="button" className="btn" disabled={signBlock !== null} title={signBlock ?? undefined} onClick={() => setOpen({ kind: "import" })}>
        Import records
      </button>
    </span>
  );

  return (
    <>
      {load.kind === "loading" && <Loading label="Loading records…" />}

      {load.kind === "unavailable" && (
        <ServiceUnavailable detail={load.detail} onRetry={() => void fetchRecords(scenario)} />
      )}

      {load.kind === "denied" && (
        <AccessDenied detail="The gateway does not allow this account to read patient records. Sign in with the patient's own wallet. No health data was loaded." />
      )}

      {load.kind === "signed-out" && (
        <p className="notice notice-warn" role="alert">
          Your gateway session ended, so your records are not shown. Sign in again with your wallet to continue.
        </p>
      )}

      {load.kind === "ready" && records.length === 0 && (
        <EmptyState
          title="No records yet"
          detail={
            gateway
              ? "You have no imported health records. This is not an error: import a synthetic FHIR bundle to add them."
              : "You have no imported health records. This is not an error: once records are imported, they appear here."
          }
        >
          {importButton || undefined}
        </EmptyState>
      )}

      {load.kind === "ready" && records.length > 0 && (
        <>
          <HowItWorks current={step} />

          <div className="toolbar" role="search">
            <div className="search">
              <label htmlFor="record-search" className="sr-only">
                Search records
              </label>
              <Icon name="search" />
              <input
                id="record-search"
                type="search"
                placeholder="Search records, e.g. diabetes or antibiotic"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && query) {
                    e.preventDefault();
                    setQuery("");
                  }
                }}
              />
              {query && (
                <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery("")}>
                  ×
                </button>
              )}
            </div>
            <div className="filters" role="group" aria-label="Filter by category">
              <button type="button" aria-pressed={category === "all"} className={category === "all" ? "is-on" : ""} onClick={() => setCategory("all")}>
                All <span className="count">{records.length}</span>
              </button>
              {CATEGORIES.filter((c) => countByCategory.has(c)).map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  className={category === c ? "is-on" : ""}
                  onClick={() => setCategory(c)}
                >
                  {RESOURCE_LABEL[c]} <span className="count">{countByCategory.get(c)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="row records-actions">
            <p className="small muted" aria-live="polite">
              {filtering ? `${visible.length} of ${records.length} records shown` : `${records.length} records`}
              {hiddenSelected > 0 && ` · ${hiddenSelected} selected ${hiddenSelected === 1 ? "version is" : "versions are"} hidden by the filter but still selected`}
            </p>
            {importButton}
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title="No records match"
              detail="Try a different word or choose another category. Your selection is not affected."
            />
          ) : (
            <div className="layout">
              <RecordList
                records={visible}
                activeKey={activeRecord?.recordKey ?? null}
                selectedCountByRecord={selectedCountByRecord}
                onOpen={setActiveKey}
              />
              {activeRecord ? (
                <VersionPanel
                  record={activeRecord}
                  selected={selected}
                  onToggle={toggle}
                  actions={
                    gateway
                      ? {
                          disabledReason: signBlock,
                          onRegister: (version) => setOpen({ kind: "register", version }),
                          onCorrect: (version) => setOpen({ kind: "correct", record: activeRecord, version }),
                        }
                      : undefined
                  }
                />
              ) : (
                <EmptyState title="Select a record" detail="Choose a record to see its versions." />
              )}
            </div>
          )}
        </>
      )}

      {USE_MOCK && (
        <details className="demo-tools">
          <summary>Demo tools</summary>
          <p className="small muted">Switch the page between its result states to check each one.</p>
          <div className="segmented" role="group" aria-label="Demo state">
            {SCENARIOS.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={scenario === s.value}
                className={scenario === s.value ? "is-on" : ""}
                onClick={() => setScenario(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </details>
      )}

      {open?.kind === "import" && (
        <ImportRecords owner={patientAddress} signBlock={signBlock} onClose={() => setOpen(null)} onChanged={reload} />
      )}
      {open?.kind === "register-pending" && (
        <ImportRecords
          owner={patientAddress}
          signBlock={signBlock}
          resume={open.pending}
          onClose={() => {
            // Reload once more on close: the count must come from the gateway's latest state.
            setOpen(null);
            reload();
          }}
          onChanged={reload}
        />
      )}
      {open?.kind === "correct" && (
        <ImportRecords
          owner={patientAddress}
          signBlock={signBlock}
          correcting={{ versionId: open.version.versionId, title: open.record.title, resourceType: open.record.resourceType }}
          onClose={() => setOpen(null)}
          onChanged={reload}
        />
      )}
      {open?.kind === "register" && (
        <RegisterDialog version={open.version} owner={patientAddress} onClose={() => setOpen(null)} onChanged={reload} />
      )}

      {/* Last on purpose: its spacer must be the final element so the fixed bar never hides content. */}
      {load.kind === "ready" && records.length > 0 && (
        <SelectionSummary
          records={records}
          selected={selected}
          patientAddress={patientAddress}
          signBlock={signBlock}
          onSharingChange={(open) => setDialog(open ? "choose" : null)}
          onProgress={setDialog}
          onGrantCreated={onGrantCreated}
          onRemove={toggle}
          onClear={() => setSelected(new Set())}
        />
      )}
    </>
  );
}

/** Registers one pending gateway version on chain with the patient's wallet, then asks the gateway to compare. */
function RegisterDialog({
  version,
  owner,
  onClose,
  onChanged,
}: {
  version: HealthRecordVersion;
  owner: Address;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [check, setCheck] = useState<"matches" | "differs" | "unreadable" | null>(null);
  const busy = tx.phase === "awaiting-signature" || tx.phase === "pending";

  const run = async () => {
    setCheck(null);
    const result = await registerVersion(version, owner, setTx);
    if (result.phase !== "confirmed") return;
    try {
      const c = await checkRegistration(version.versionId);
      setCheck(c.registered && c.ownerMatches && c.digestMatches ? "matches" : "differs");
    } catch {
      setCheck("unreadable");
    }
    onChanged();
  };

  return (
    <Modal title="Register this version on the chain" onClose={onClose} locked={busy}>
      <div className="stack">
        <h3>Register this version on the chain</h3>
        <p className="small muted">
          Your wallet records the encrypted version's digest and an opaque ID on the chain. No clinical text goes on the chain.
          Until it is registered, this version cannot be shared.
        </p>
        {tx.phase !== "idle" && <TxProgress state={tx} />}
        {check === "matches" && (
          <p className="notice notice-ok" role="status">
            Registered. The gateway confirms the chain record matches its encrypted copy.
          </p>
        )}
        {check === "differs" && (
          <p className="notice notice-error" role="alert">
            Registered, but the gateway reports that the chain record does not match its copy. This version will not be shared.
          </p>
        )}
        {check === "unreadable" && (
          <p className="notice notice-warn" role="status">
            Registered on the chain. The gateway's comparison could not be read right now; the record list shows the current state.
          </p>
        )}
        <div className="wizard-actions">
          <button type="button" className="btn btn-outline" disabled={busy} onClick={onClose}>
            Close
          </button>
          {tx.phase !== "confirmed" && (
            <button type="button" className="btn" disabled={busy} onClick={() => void run()}>
              {tx.phase === "idle" ? "Register with MetaMask" : "Try again"}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
