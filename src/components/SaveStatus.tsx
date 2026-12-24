import type { SaveStatusState } from "../types/invoice";

interface SaveStatusProps {
  status: SaveStatusState | null;
}

export function SaveStatus({ status }: SaveStatusProps) {
  return (
    <div
      id="saveStatus"
      style={{ color: status?.isError ? "red" : "green" }}
    >
      {status?.message ?? ""}
    </div>
  );
}
