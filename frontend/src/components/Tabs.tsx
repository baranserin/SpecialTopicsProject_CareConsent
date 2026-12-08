import { useRef, type KeyboardEvent } from "react";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  /** A count shown next to the label (for example the number of rows). */
  count?: number;
  /** A highlighted count that needs attention (for example requests still pending). */
  alert?: number;
  alertLabel?: string;
}

interface TabsProps<T extends string> {
  label: string;
  /** Prefix for the tab and panel ids: `${idBase}-tab-${id}`, `${idBase}-panel-${id}`. */
  idBase: string;
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
}

/**
 * WAI-ARIA tabs: one tab stop, Left/Right/Home/End move between tabs and select them. The page renders
 * the selected panel with `tabPanelProps`.
 */
export function Tabs<T extends string>({ label, idBase, items, value, onChange }: TabsProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = items.length - 1;
    const next = e.key === "ArrowRight" ? (i === last ? 0 : i + 1) : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next === null) return;
    e.preventDefault();
    onChange(items[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((t, i) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${idBase}-tab-${t.id}`}
            aria-selected={on}
            aria-controls={`${idBase}-panel-${t.id}`}
            tabIndex={on ? 0 : -1}
            className={`tab${on ? " is-on" : ""}`}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => move(e, i)}
          >
            {t.label}
            {t.count !== undefined && <span className="count num">{t.count}</span>}
            {t.alert !== undefined && t.alert > 0 && (
              <span className="tab-alert num" title={t.alertLabel}>
                {t.alert}
                {t.alertLabel && <span className="sr-only"> {t.alertLabel}</span>}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function tabPanelProps(idBase: string, id: string): { role: "tabpanel"; id: string; "aria-labelledby": string; tabIndex: number } {
  return { role: "tabpanel", id: `${idBase}-panel-${id}`, "aria-labelledby": `${idBase}-tab-${id}`, tabIndex: 0 };
}
