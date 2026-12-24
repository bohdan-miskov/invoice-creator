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
  labelledBy?: string;
  closeOnBackdropClick?: boolean;
  closeOnEsc?: boolean;
  className?: string;
  children: ReactNode;
}

const EXIT_DURATION_MS = 160;

const SIZE_CLASS: Record<ModalSize, string> = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
};

export function Modal({
  isOpen,
  onClose,
  size = "md",
  labelledBy,
  closeOnBackdropClick = true,
  closeOnEsc = true,
  className,
  children,
}: ModalProps) {
  const [isRendered, setIsRendered] = useState(isOpen);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  if (isOpen && !isRendered) {
    setIsRendered(true);
  }

  useEffect(() => {
    if (isOpen || !isRendered) return;

    const timer = window.setTimeout(() => {
      setIsRendered(false);
    }, EXIT_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [isOpen, isRendered]);

  // Блокування скролу (scrollbar-gutter: stable на html вже вирішує стрибок)
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    dialogRef.current?.focus();

    return () => {
      document.documentElement.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Закриття по Escape
  useEffect(() => {
    if (!isOpen || !closeOnEsc) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCloseRef.current();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeOnEsc]);

  if (!isRendered) return null;

  const isClosing = !isOpen;

  function handleBackdropMouseDown(e: MouseEvent<HTMLDivElement>) {
    if (closeOnBackdropClick && e.target === e.currentTarget) {
      onClose();
    }
  }

  return createPortal(
    <div
      className={clsx(styles.backdrop, isClosing && styles.backdropClosing)}
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        ref={dialogRef}
        className={clsx(
          styles.dialog,
          SIZE_CLASS[size],
          isClosing && styles.dialogClosing,
          className,
        )}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
