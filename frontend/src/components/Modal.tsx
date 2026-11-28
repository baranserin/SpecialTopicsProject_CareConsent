import { useEffect, useRef, type ReactNode } from "react";

interface ModalProps {
  title: string;
  onClose: () => void;
  /** While true (a transaction is running) the dialog cannot be dismissed. */
  locked?: boolean;
  children: ReactNode;
}

/** Simple accessible dialog: Escape and backdrop close it, focus moves inside while it is open. */
export function Modal({ title, onClose, locked = false, children }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Keep the latest callbacks without re-running the effect (which would steal focus on every render).
  const closeRef = useRef(onClose);
  const lockedRef = useRef(locked);
  closeRef.current = onClose;
  lockedRef.current = locked;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !lockedRef.current) closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus?.();
    };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !locked && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose} disabled={locked}>
          ×
        </button>
        {children}
      </div>
    </div>
  );
}
