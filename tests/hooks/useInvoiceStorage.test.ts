import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useInvoiceStorage } from "../../src/hooks/useInvoiceStorage";
import {
  saveInvoiceToHistory,
  saveProductsToStorage,
} from "../../src/utils/storage";
import { createInvoiceSnapshot } from "../helpers/factories";

describe("useInvoiceStorage", () => {
  it("loads initial products, history, and usage stats", () => {
    saveProductsToStorage(["Кабель", "Лампа", "Вимикач"]);
    saveInvoiceToHistory(createInvoiceSnapshot({ invoiceNumber: "1" }));

    const { result } = renderHook(() => useInvoiceStorage());
    expect(result.current.products).toEqual(["Кабель", "Лампа", "Вимикач"]);
    expect(result.current.history).toHaveLength(1);
    expect(result.current.storageUsage.productsCount).toBe(3);
  });

  it("syncs state after generation, keeps quotaHit on refresh, and clears on successful sync", () => {
    const { result } = renderHook(() => useInvoiceStorage());
    const rec = saveInvoiceToHistory(createInvoiceSnapshot()).history;

    act(() => {
      result.current.syncAfterGeneration(["Новий товар"], rec, true);
    });
    expect(result.current.products).toEqual(["Новий товар"]);
    expect(result.current.history).toHaveLength(1);
    expect(result.current.quotaHit).toBe(true);

    // Background storage refresh must not hide an active quota warning
    act(() => {
      result.current.refreshStorageUsage();
    });
    expect(result.current.quotaHit).toBe(true);

    act(() => {
      result.current.syncAfterGeneration(["Новий товар"], rec, false);
    });
    expect(result.current.quotaHit).toBe(false);
  });

  it("deletes history record and clears old or all suggestions", () => {
    saveProductsToStorage(["A", "B", "C", "D"]);
    const record = saveInvoiceToHistory(createInvoiceSnapshot()).history[0];
    const { result } = renderHook(() => useInvoiceStorage());

    act(() => {
      result.current.deleteHistoryRecord(record.id);
    });
    expect(result.current.history).toHaveLength(0);

    let removed = 0;
    act(() => {
      removed = result.current.clearOldSuggestions();
    });
    expect(removed).toBe(2);
    expect(result.current.products).toEqual(["C", "D"]);

    act(() => {
      removed = result.current.clearAllSuggestions();
    });
    expect(removed).toBe(2);
    expect(result.current.products).toEqual([]);
  });
});
