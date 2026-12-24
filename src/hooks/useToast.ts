import { useCallback, useEffect, useRef, useState } from "react";
import type { SaveStatusState } from "../types/invoice";

const AUTO_DISMISS_MS = 5000;

export function useToast() {
  const [status, setStatus] = useState<SaveStatusState | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const dismissToast = useCallback(() => {
    clearTimer();
    setIsOpen(false);
  }, [clearTimer]);

  const showToast = useCallback(
    (message: string, isError = false) => {
      clearTimer();
      setStatus({ message, isError });
      setIsOpen(true);
      timerRef.current = window.setTimeout(() => {
        setIsOpen(false);
        timerRef.current = null;
      }, AUTO_DISMISS_MS);
    },
    [clearTimer]
  );

  return { status, isOpen, showToast, dismissToast };
}
