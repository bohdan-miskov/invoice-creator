import type { SaveStatusState } from "../types/invoice";

interface SaveStatusProps {
  status: SaveStatusState | null;
}

export function SaveStatus({ status }: SaveStatusProps) {
  if (!status?.message) {
    return <div id="saveStatus" aria-live="polite" />;
  }

  return (
    <div
      id="saveStatus"
      role="status"
      aria-live="polite"
      className={status.isError ? "save-status--error" : "save-status--success"}
    >
      {status.message}
    </div>
  );
}
