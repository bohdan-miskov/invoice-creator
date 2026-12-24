import { useEffect, useRef, type ReactNode } from "react";

export type ConfirmModalVariant = "default" | "danger";

interface ConfirmModalProps {
  isOpen: boolean;
  variant?: ConfirmModalVariant;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  variant = "default",
  title,
  description,
  confirmLabel,
  cancelLabel = "Скасувати",
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // For destructive actions, focus Cancel by default to prevent accidental Enter deletes
    const target =
      variant === "danger" ? cancelBtnRef.current : confirmBtnRef.current;
    target?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, variant, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === "danger";

  return (
    <div
      className={`modal-backdrop ${isDanger ? "modal-backdrop--danger" : ""}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        className={`modal-dialog ${isDanger ? "modal-dialog--danger" : "modal-dialog--default"}`}
        role={isDanger ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-desc"
      >
        <div className="modal-header">
          <span className="modal-icon" aria-hidden="true">
            {isDanger ? "!" : "i"}
          </span>
          <div className="modal-header-text">
            {isDanger && (
              <span className="modal-badge-danger">Увага: критична дія</span>
            )}
            <h2 id="confirm-modal-title" className="modal-title">
              {title}
            </h2>
          </div>
        </div>

        <div id="confirm-modal-desc" className="modal-body">
          {description}
        </div>

        <div className="modal-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="btn-secondary"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            className={isDanger ? "btn-danger" : "btn-primary"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
