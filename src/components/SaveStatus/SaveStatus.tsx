import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import type { SaveStatusState } from "../../types/invoice";
import { Button } from "../Button";
import styles from "./SaveStatus.module.css";

interface SaveStatusProps {
  status: SaveStatusState | null;
  isOpen: boolean;
  onDismiss: () => void;
}

const EXIT_DURATION_MS = 170;

export function SaveStatus({ status, isOpen, onDismiss }: SaveStatusProps) {
  const [shouldRender, setShouldRender] = useState(isOpen && status !== null);
  const [phase, setPhase] = useState<"entering" | "open" | "closing">(
    "entering"
  );

  // Keep mounted while opening without synchronous setState in useEffect
  if (isOpen && status && !shouldRender) {
    setShouldRender(true);
    setPhase("entering");
  }

  useEffect(() => {
    if (isOpen && status) {
      let raf1 = 0;
      let raf2 = 0;
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setPhase("open");
        });
      });

      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    if (!shouldRender) return;

    const raf = window.requestAnimationFrame(() => {
      setPhase("closing");
    });
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, EXIT_DURATION_MS);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [isOpen, status, shouldRender]);

  if (!shouldRender || !status) return null;

  return createPortal(
    <div className={styles.viewport}>
      <div
        id="saveStatus"
        role={status.isError ? "alert" : "status"}
        aria-live={status.isError ? "assertive" : "polite"}
        className={clsx(
          styles.toast,
          status.isError ? styles.error : styles.success,
          phase === "open" && styles.toastOpen,
          phase === "closing" && styles.toastClosing
        )}
      >
        {status.isError ? (
          <AlertTriangle size={18} strokeWidth={2} className={styles.icon} />
        ) : (
          <CheckCircle2 size={18} strokeWidth={2} className={styles.icon} />
        )}
        <span className={styles.message}>{status.message}</span>
        <Button
          variant="iconClose"
          aria-label="Закрити сповіщення"
          title="Закрити"
          onClick={onDismiss}
        >
          <X size={15} strokeWidth={2} />
        </Button>
      </div>
    </div>,
    document.body
  );
}
