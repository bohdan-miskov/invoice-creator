import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useInvoiceForm } from "../../src/hooks/useInvoiceForm";
import {
  loadInvoiceDraft,
  saveInvoiceDraft,
  saveInvoiceNumber,
} from "../../src/utils/storage";
import {
  createInvoiceSnapshot,
  createSerializableItem,
} from "../helpers/factories";

describe("useInvoiceForm", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("initializes with default state and one empty row when no draft exists", () => {
    const { result } = renderHook(() => useInvoiceForm());
    expect(result.current.restoredDraft).toBe(false);
    expect(result.current.items).toHaveLength(1);
    expect(result.current.formData.hasDiscount).toBe(false);
    expect(result.current.activeBanner).toBeNull();
  });

  it("restores draft from localStorage and does not restore activeBanner", () => {
    saveInvoiceDraft(
      createInvoiceSnapshot({
        buyer: "Чернетковий покупець",
        invoiceNumber: "777",
        hasDiscount: true,
        items: [createSerializableItem({ productName: "Труба" })],
      })
    );

    const { result } = renderHook(() => useInvoiceForm());
    expect(result.current.restoredDraft).toBe(true);
    expect(result.current.formData.buyer).toBe("Чернетковий покупець");
    expect(result.current.formData.invoiceNumber).toBe("777");
    expect(result.current.formData.hasDiscount).toBe(true);
    expect(result.current.items[0].productName).toBe("Труба");
    expect(result.current.activeBanner).toBeNull();
  });

  it("auto-saves non-default changes to draft with debounce and clears on reset", () => {
    vi.useFakeTimers();
    const onDraftSaved = vi.fn();
    const { result } = renderHook(() => useInvoiceForm(onDraftSaved));

    act(() => {
      result.current.handleFieldChange("buyer", "ТОВ Новий");
    });

    expect(loadInvoiceDraft()).toBeNull();
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(loadInvoiceDraft()?.buyer).toBe("ТОВ Новий");
    expect(onDraftSaved).toHaveBeenCalled();

    act(() => {
      result.current.resetForm();
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(loadInvoiceDraft()).toBeNull();
    expect(result.current.items).toHaveLength(1);
  });

  it("adds, duplicates, moves, and deletes rows safely", () => {
    const { result } = renderHook(() => useInvoiceForm());
    const firstId = result.current.items[0].id;

    act(() => {
      result.current.handleItemChange(firstId, "productName", "Товар А");
      result.current.handleAddRow();
    });
    const secondId = result.current.items[1].id;
    expect(result.current.pendingFocusItemId).toBe(secondId);

    act(() => {
      result.current.clearPendingFocus();
      result.current.handleItemChange(secondId, "productName", "Товар Б");
      result.current.handleDuplicateRow(firstId);
    });
    expect(result.current.items.map((i) => i.productName)).toEqual([
      "Товар А",
      "Товар А",
      "Товар Б",
    ]);

    act(() => {
      result.current.handleMoveRow(secondId, "up");
    });
    expect(result.current.items.map((i) => i.productName)).toEqual([
      "Товар А",
      "Товар Б",
      "Товар А",
    ]);

    const dupId = result.current.items[2].id;
    act(() => {
      result.current.deleteItemById(dupId);
      result.current.deleteItemById(secondId);
    });
    expect(result.current.items).toHaveLength(1);

    // Must not delete the last remaining row
    act(() => {
      result.current.deleteItemById(result.current.items[0].id);
    });
    expect(result.current.items).toHaveLength(1);
  });

  it("applies loaded invoice in edit and duplicate modes", () => {
    saveInvoiceNumber("100");
    const { result } = renderHook(() => useInvoiceForm());
    const preview = {
      sourceName: "test.docx",
      totalSum: "500.00",
      itemCount: 1,
      data: createInvoiceSnapshot({
        invoiceNumber: "55",
        invoiceDate: "2025-05-01",
        buyer: "Старий покупець",
      }),
    };

    let applied = "";
    act(() => {
      applied = result.current.applyLoadedInvoice(preview, "edit");
    });
    expect(applied).toBe("55");
    expect(result.current.formData.invoiceNumber).toBe("55");
    expect(result.current.formData.invoiceDate).toBe("2025-05-01");
    expect(result.current.activeBanner).toEqual({
      mode: "edit",
      invoiceNumber: "55",
    });

    act(() => {
      applied = result.current.applyLoadedInvoice(preview, "duplicate");
    });
    expect(applied).toBe("143");
    expect(result.current.formData.invoiceNumber).toBe("143");
    expect(result.current.formData.invoiceDate).not.toBe("2025-05-01");
    expect(result.current.activeBanner).toEqual({
      mode: "duplicate",
      invoiceNumber: "55",
    });
  });
});
