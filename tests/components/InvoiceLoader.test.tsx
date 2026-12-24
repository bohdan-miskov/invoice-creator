import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InvoiceLoader } from "../../src/components/InvoiceLoader/InvoiceLoader";
import type { StorageUsageInfo } from "../../src/types/invoice";
import { createSavedRecord } from "../helpers/factories";

const defaultUsage: StorageUsageInfo = {
  usedBytes: 2048,
  estimatedQuotaBytes: 5 * 1024 * 1024,
  usagePercent: 0.1,
  productsCount: 4,
  historyCount: 1,
  isNearLimit: false,
  isCritical: false,
};

describe("InvoiceLoader", () => {
  it("toggles history panel, shows empty message, and hides clear buttons when no suggestions", async () => {
    const user = userEvent.setup();
    render(
      <InvoiceLoader
        history={[]}
        storageUsage={{ ...defaultUsage, productsCount: 0, historyCount: 0 }}
        previewResetKey={0}
        onRequestLoad={vi.fn()}
        onRequestDeleteHistory={vi.fn()}
        onRequestClearOldSuggestions={vi.fn()}
        onRequestClearAllSuggestions={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /Історія \(0\/20\)/ }));
    expect(screen.getByText(/Історія поки порожня/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Очистити старі підказки (50%)" })
    ).not.toBeInTheDocument();
  });

  it("renders history record actions and invokes edit, duplicate, and delete", async () => {
    const user = userEvent.setup();
    const record = createSavedRecord();
    const onRequestLoad = vi.fn();
    const onRequestDeleteHistory = vi.fn();

    render(
      <InvoiceLoader
        history={[record]}
        storageUsage={defaultUsage}
        previewResetKey={0}
        onRequestLoad={onRequestLoad}
        onRequestDeleteHistory={onRequestDeleteHistory}
        onRequestClearOldSuggestions={vi.fn()}
        onRequestClearAllSuggestions={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /Історія \(1\/20\)/ }));
    await user.click(screen.getByRole("button", { name: "Редагувати" }));
    expect(onRequestLoad).toHaveBeenCalledWith(
      expect.objectContaining({ data: record.data }),
      "edit",
      "з історії браузера"
    );

    await user.click(screen.getByRole("button", { name: "Дублювати" }));
    expect(onRequestLoad).toHaveBeenCalledWith(
      expect.objectContaining({ data: record.data }),
      "duplicate",
      "з історії браузера"
    );

    await user.click(
      screen.getByRole("button", {
        name: `Видалити накладну № ${record.data.invoiceNumber} з історії`,
      })
    );
    expect(onRequestDeleteHistory).toHaveBeenCalledWith(record);
  });

  it("shows error when uploading a non-docx file", async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(
      <InvoiceLoader
        history={[]}
        storageUsage={defaultUsage}
        previewResetKey={0}
        onRequestLoad={vi.fn()}
        onRequestDeleteHistory={vi.fn()}
        onRequestClearOldSuggestions={vi.fn()}
        onRequestClearAllSuggestions={vi.fn()}
      />
    );

    const input = document.getElementById("docxFileInput") as HTMLInputElement;
    await user.upload(input, new File(["hello"], "bad.txt", { type: "text/plain" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(".docx");
  });
});
