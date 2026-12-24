import clsx from "clsx";
import type { SaveStatusState } from "../../types/invoice";
import styles from "./SaveStatus.module.css";

interface SaveStatusProps {
  status: SaveStatusState | null;
}

export function SaveStatus({ status }: SaveStatusProps) {
  if (!status?.message) {
    return <div id="saveStatus" className={styles.status} aria-live="polite" />;
  }

  return (
    <div
      id="saveStatus"
      role="status"
      aria-live="polite"
      className={clsx(
        styles.status,
        status.isError ? styles.error : styles.success
      )}
    >
      {status.message}
    </div>
  );
}
