import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import styles from "./Modal.module.css";

export type ModalSize = "sm" | "md" | "lg";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  size?: ModalSize;
  role?: "dialog" | "alertdialog";
  labelledBy?: string;
  describedBy?: string;
  closeOnBackdropClick?: boolean;
  closeOnEsc?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  className?: string;
  children: ReactNode;
}

const EXIT_DURATION_MS = 180;

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const SIZE_CLASS: Record<ModalSize, string> = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
};

export function Modal({
  isOpen,
  onClose,
  size = "md",
  role = "dialog",
  labelledBy,
  describedBy,
  closeOnBackdropClick = true,
  closeOnEsc = true,
  initialFocusRef,
  className,
  children,
}: ModalProps) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [phase, setPhase] = useState<"entering" | "open" | "closing">(
    isOpen ? "entering" : "closing"
  );
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

  // Keep mounted while opening without synchronous setState in useEffect
  if (isOpen && !shouldRender) {
    setShouldRender(true);
    setPhase("entering");
  }

  // Manage enter / exit animation lifecycle asynchronously
  useEffect(() => {
    if (isOpen) {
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
  }, [isOpen, shouldRender]);

  // Body scroll lock (with scrollbar compensation) & focus management
  useEffect(() => {
    if (!isOpen) return;

    previousActiveRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const computedPaddingRight =
      parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
    const widthBefore = document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    const widthDelta = document.documentElement.clientWidth - widthBefore;
    if (widthDelta > 0) {
      document.body.style.paddingRight = `${computedPaddingRight + widthDelta}px`;
    }

    const focusTimer = window.setTimeout(() => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
      } else {
        dialogRef.current?.focus();
      }
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      previousActiveRef.current?.focus();
    };
  }, [isOpen, initialFocusRef]);

  // Escape key & focus trap
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && closeOnEsc) {
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusable.length === 0) {
          e.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closeOnEsc, onClose]);

  if (!shouldRender) return null;

  function handleBackdropMouseDown(e: MouseEvent<HTMLDivElement>) {
    if (closeOnBackdropClick && e.target === e.currentTarget) {
      onClose();
    }
  }

  return createPortal(
    <div
      className={clsx(
        styles.backdrop,
        phase === "open" && styles.backdropOpen,
        phase === "closing" && styles.backdropClosing
      )}
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        ref={dialogRef}
        className={clsx(
          styles.dialog,
          SIZE_CLASS[size],
          phase === "open" && styles.dialogOpen,
          phase === "closing" && styles.dialogClosing,
          className
        )}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
