import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";

/**
 * A small "About this data" button that shows a longer technical note on demand, so pages stay
 * readable. Keyboard and screen-reader friendly: a real button with aria-expanded/aria-controls,
 * Escape or a click outside closes it and returns focus to the button. The note is ordinary text
 * in the DOM while open, never a hover-only tooltip.
 */
export function InfoTip({ label = "About this data", align = "start", children }: { label?: string; align?: "start" | "end"; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  return (
    <span className={`infotip${align === "end" ? " infotip-end" : ""}`} ref={root}>
      <button type="button" ref={btn} className="infotip-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <Icon name="info" size={14} />
        {label}
      </button>
      {open && (
        <span className="infotip-pop" id={id} role="note">
          {children}
        </span>
      )}
    </span>
  );
}
