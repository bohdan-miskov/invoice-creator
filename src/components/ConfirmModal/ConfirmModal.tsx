import { useId, useRef, type ReactNode } from "react";
import { AlertTriangle, Info } from "lucide-react";
import { Button } from "../Button";
import { Modal } from "../Modal";
import styles from "./ConfirmModal.module.css";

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
  const titleId = useId();
  const descId = useId();
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  const isDanger = variant === "danger";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      size="md"
      role={isDanger ? "alertdialog" : "dialog"}
      labelledBy={titleId}
      describedBy={descId}
      initialFocusRef={isDanger ? cancelBtnRef : confirmBtnRef}
      className={isDanger ? styles.dialogDanger : styles.dialogDefault}
    >
      <div className={styles.header}>
        <span className={styles.icon} aria-hidden="true">
          {isDanger ? (
            <AlertTriangle size={18} strokeWidth={2} />
          ) : (
            <Info size={18} strokeWidth={2} />
          )}
        </span>
        <div className={styles.headerText}>
          {isDanger && (
            <span className={styles.badgeDanger}>Критична дія</span>
          )}
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
        </div>
      </div>

      <div id={descId} className={styles.body}>
        {description}
      </div>

      <div className={styles.actions}>
        <Button ref={cancelBtnRef} variant="secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          ref={confirmBtnRef}
          variant={isDanger ? "danger" : "primary"}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
