import { useEffect, useMemo, useRef, useState } from "react";
import { rememberGrant } from "../chain/grantMemory";
import { computeScopeCommitment, type Address, type Bytes32, type HealthRecord } from "../types/models";
import { GrantForm } from "./GrantForm";
import { Modal } from "./Modal";

interface SelectionSummaryProps {
  records: HealthRecord[];
  selected: ReadonlySet<string>;
  patientAddress: Address;
  /** Why signing is impossible right now (preview, wrong network, signed out); null when possible. */
  signBlock: string | null;
  /** Reports whether the sharing dialog is open (drives the step guide). */
  onSharingChange?: (open: boolean) => void;
  /** Where the patient is inside the dialog (drives the step guide). */
  onProgress?: (p: "choose" | "review" | "done") => void;
  onGrantCreated?: () => void;
  onRemove: (versionId: string) => void;
  onClear: () => void;
}

/**
 * Selection bar: appears once something is selected, lists what is selected and opens the sharing
 * dialog. It sits in the page flow behind a spacer so it never hides the last records.
 */
export function SelectionSummary({
  records,
  selected,
  patientAddress,
  signBlock,
  onSharingChange,
  onProgress,
  onGrantCreated,
  onRemove,
  onClear,
}: SelectionSummaryProps) {
  const items = useMemo(
    () =>
      records.flatMap((record) =>
        record.versions
          .map((v, i) => ({ record, version: v, n: i + 1 }))
          .filter(({ version }) => selected.has(version.versionId)),
      ),
    [records, selected],
  );

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // The bar is fixed to the viewport; a spacer as tall as the bar keeps the end of the page reachable.
  const barRef = useRef<HTMLElement>(null);
  const [barHeight, setBarHeight] = useState(0);
  const hasItems = items.length > 0;
  useEffect(() => {
    const el = barRef.current;
    if (!hasItems || !el) {
      setBarHeight(0);
      return;
    }
    const measure = () => setBarHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasItems]);
  const [didCreate, setDidCreate] = useState(false);

  const scope = useMemo((): { value: Bytes32 } | { error: string } | null => {
    if (items.length === 0) return null;
    try {
      return { value: computeScopeCommitment(patientAddress, items.map((i) => i.version.versionId)) as Bytes32 };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [items, patientAddress]);

  const setDialog = (value: boolean) => {
    setOpen(value);
    onSharingChange?.(value);
  };

  function closeDialog() {
    setDialog(false);
    // After a successful grant the selection is emptied; otherwise it is kept.
    if (didCreate) {
      setDidCreate(false);
      onClear();
    }
  }

  const labels = items.map(({ record, n }) => `${record.title} · version ${n}`);

  if (items.length === 0 && !open) return null;

  return (
    <>
      {items.length > 0 && (
        <>
          <div className="sharebar-spacer" style={{ height: barHeight + 28 }} aria-hidden="true" />
          <aside className="sharebar" ref={barRef} aria-label="Record versions selected for sharing">
            <div className="sharebar-main">
              <strong>
                {items.length} record {items.length === 1 ? "version" : "versions"} selected
              </strong>
              <ul className="sharebar-chips">
                {items.map(({ record, version, n }) => (
                  <li key={version.versionId} className="chip-removable">
                    {record.title} · v{n}
                    <button
                      type="button"
                      aria-label={`Remove ${record.title} version ${n}`}
                      onClick={() => onRemove(version.versionId)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              {scope && "error" in scope && (
                <p className="small error-text" role="alert">
                  {scope.error}
                </p>
              )}
            </div>
            <div className="sharebar-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={onClear}>
                Clear
              </button>
              <button type="button" className="btn" disabled={!scope || !("value" in scope)} onClick={() => setDialog(true)}>
                Share selected records
              </button>
            </div>
          </aside>
        </>
      )}

      {open && scope && "value" in scope && (
        <Modal title="Share record versions" showTitle locked={busy} onClose={closeDialog}>
          <GrantForm
            patient={patientAddress}
            scopeCommitment={scope.value}
            versionIds={items.map((i) => i.version.versionId)}
            versionCount={items.length}
            itemLabels={labels}
            signBlock={signBlock}
            onBusyChange={setBusy}
            onProgress={onProgress}
            onCancel={closeDialog}
            onCreated={(grantId) => {
              rememberGrant({
                grantId,
                versionIds: items.map((i) => i.version.versionId),
                savedAt: Date.now(),
              });
              setDidCreate(true);
              onGrantCreated?.();
            }}
          />
        </Modal>
      )}
    </>
  );
}
