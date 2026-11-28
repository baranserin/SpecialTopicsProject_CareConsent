import { useMemo, useState } from "react";
import { computeScopeCommitment, type Address, type Bytes32, type HealthRecord } from "../types/models";
import { GrantForm } from "./GrantForm";
import { Modal } from "./Modal";

interface SelectionSummaryProps {
  records: HealthRecord[];
  selected: ReadonlySet<string>;
  patientAddress: Address;
  /** True only with a signed-in wallet session for the patient account. */
  canSign: boolean;
  /** Reports whether the sharing dialog is open (drives the step guide). */
  onSharingChange?: (open: boolean) => void;
  onGrantCreated?: () => void;
  onRemove: (versionId: string) => void;
  onClear: () => void;
}

/**
 * Bottom "share bar": appears once something is selected, shows what is in the basket and opens
 * the sharing dialog. The scope commitment stays in the technical details of the dialog.
 */
export function SelectionSummary({
  records,
  selected,
  patientAddress,
  canSign,
  onSharingChange,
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
    // After a successful grant the basket is emptied; otherwise the selection is kept.
    if (didCreate) {
      setDidCreate(false);
      onClear();
    }
  }

  if (items.length === 0 && !open) return null;

  return (
    <>
      {items.length > 0 && (
        <aside className="sharebar" aria-label="Items selected for sharing">
          <div className="sharebar-main">
            <strong className="sharebar-count">
              {items.length} {items.length === 1 ? "item" : "items"} selected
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
            {scope && "error" in scope && <p className="small error-text" role="alert">{scope.error}</p>}
          </div>
          <div className="sharebar-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClear}>
              Clear
            </button>
            <button type="button" className="btn" disabled={!scope || !("value" in scope)} onClick={() => setDialog(true)}>
              Share these items →
            </button>
          </div>
        </aside>
      )}

      {open && scope && "value" in scope && (
        <Modal title="Share your records" onClose={closeDialog}>
          <GrantForm
            patient={patientAddress}
            scopeCommitment={scope.value}
            versionCount={items.length}
            itemLabels={items.map(({ record, n }) => `${record.title} · version ${n}`)}
            canSign={canSign}
            onCancel={closeDialog}
            onCreated={() => {
              setDidCreate(true);
              onGrantCreated?.();
            }}
          />
        </Modal>
      )}
    </>
  );
}
