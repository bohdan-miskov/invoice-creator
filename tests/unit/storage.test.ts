import { describe, expect, it, vi } from "vitest";
import {
  clearAllProductSuggestions,
  clearInvoiceDraft,
  clearOldProductSuggestions,
  DEFAULT_APP_SETTINGS,
  getLocalStorageUsage,
  loadAppSettings,
  loadInvoiceDraft,
  loadInvoiceHistory,
  loadInvoiceNumber,
  loadProductsFromStorage,
  MAX_HISTORY_ITEMS,
  persistGeneratedInvoice,
  removeInvoiceFromHistory,
  saveAppSettings,
  saveInvoiceDraft,
  saveInvoiceNumber,
  saveInvoiceNumberIfHigher,
  saveInvoiceToHistory,
  saveProductsToStorage,
} from "../../src/utils/storage";
import {
  createInvoiceSnapshot,
  createSavedRecord,
  createSerializableItem,
} from "../helpers/factories";

describe("app settings storage", () => {
  it("returns defaults when storage is empty or corrupted", () => {
    expect(loadAppSettings()).toEqual(DEFAULT_APP_SETTINGS);
    localStorage.setItem("appSettings", "{bad json");
    expect(loadAppSettings()).toEqual(DEFAULT_APP_SETTINGS);
  });

  it("saves and sanitizes invalid setting values", () => {
    saveAppSettings({
      invoiceNumberStep: 10,
      defaultFileName: "Рахунок",
      defaultSupplier: "ТОВ Тест",
      defaultBuyer: "ФОП",
      uiScale: 125,
    });
    expect(loadAppSettings()).toEqual({
      invoiceNumberStep: 10,
      defaultFileName: "Рахунок",
      defaultSupplier: "ТОВ Тест",
      defaultBuyer: "ФОП",
      uiScale: 125,
    });

    localStorage.setItem(
      "appSettings",
      JSON.stringify({
        invoiceNumberStep: 0,
        defaultFileName: "   ",
        defaultSupplier: "",
        defaultBuyer: 123,
        uiScale: 999,
      })
    );
    expect(loadAppSettings()).toEqual({
      ...DEFAULT_APP_SETTINGS,
      uiScale: 160,
    });
  });
});

describe("invoice numbering", () => {
  it("generates a 6-digit random number when storage is empty", () => {
    const num = loadInvoiceNumber();
    expect(num).toMatch(/^\d{6}$/);
  });

  it("increments numeric-only numbers by configured step and strips leading zeros", () => {
    saveAppSettings({ ...DEFAULT_APP_SETTINGS, invoiceNumberStep: 43 });
    saveInvoiceNumber("100");
    expect(loadInvoiceNumber()).toBe("143");

    saveInvoiceNumber("005");
    expect(loadInvoiceNumber()).toBe("48");
  });

  it("preserves alphanumeric prefix and trailing zero padding", () => {
    saveAppSettings({ ...DEFAULT_APP_SETTINGS, invoiceNumberStep: 43 });
    saveInvoiceNumber("А-005");
    expect(loadInvoiceNumber()).toBe("А-048");
  });

  it("saveInvoiceNumberIfHigher updates only when prefix matches and number is higher", () => {
    saveInvoiceNumber("200");
    saveInvoiceNumberIfHigher("150");
    expect(JSON.parse(localStorage.getItem("lastInvoiceNumber")!)).toBe("200");

    saveInvoiceNumberIfHigher("250");
    expect(JSON.parse(localStorage.getItem("lastInvoiceNumber")!)).toBe("250");

    saveInvoiceNumberIfHigher("А-999");
    expect(JSON.parse(localStorage.getItem("lastInvoiceNumber")!)).toBe("250");
  });

  it("saveInvoiceNumberIfHigher writes directly when no number exists yet", () => {
    saveInvoiceNumberIfHigher("50");
    expect(JSON.parse(localStorage.getItem("lastInvoiceNumber")!)).toBe("50");
  });
});

describe("product suggestions storage", () => {
  it("filters out non-string items when loading products", () => {
    localStorage.setItem("products", JSON.stringify(["Кабель", 42, null, "Лампа"]));
    expect(loadProductsFromStorage()).toEqual(["Кабель", "Лампа"]);
  });

  it("clears half (rounded up) of oldest suggestions", () => {
    saveProductsToStorage(["A", "B", "C", "D", "E"]);
    const result = clearOldProductSuggestions(0.5);
    expect(result).toEqual({
      products: ["D", "E"],
      removedCount: 3,
    });
    expect(loadProductsFromStorage()).toEqual(["D", "E"]);
  });

  it("clears all suggestions", () => {
    saveProductsToStorage(["A", "B"]);
    expect(clearAllProductSuggestions()).toEqual({
      products: [],
      removedCount: 2,
    });
    expect(loadProductsFromStorage()).toEqual([]);
  });
});

describe("invoice history storage", () => {
  it("deduplicates entries with identical fileName, date, and invoiceNumber", () => {
    const first = createInvoiceSnapshot({
      invoiceNumber: "101",
      buyer: "Покупець 1",
    });
    const updated = createInvoiceSnapshot({
      invoiceNumber: "101",
      buyer: "Покупець 2",
    });

    saveInvoiceToHistory(first);
    const { history, saved } = saveInvoiceToHistory(updated);
    expect(saved).toBe(true);
    expect(history).toHaveLength(1);
    expect(history[0].data.buyer).toBe("Покупець 2");
  });

  it("caps history at MAX_HISTORY_ITEMS", () => {
    for (let i = 1; i <= MAX_HISTORY_ITEMS + 5; i += 1) {
      saveInvoiceToHistory(createInvoiceSnapshot({ invoiceNumber: String(i) }));
    }
    const history = loadInvoiceHistory();
    expect(history).toHaveLength(MAX_HISTORY_ITEMS);
    expect(history[0].data.invoiceNumber).toBe(String(MAX_HISTORY_ITEMS + 5));
  });

  it("validates history records at runtime and drops corrupted entries", () => {
    const valid = createSavedRecord({ id: "ok" });
    localStorage.setItem(
      "invoiceHistory",
      JSON.stringify([
        valid,
        null,
        { id: "missing-data" },
        { ...valid, id: "bad-item", data: { ...valid.data, items: [{ broken: true }] } },
        { ...valid, id: "bad-count", itemCount: "not-a-number" },
      ])
    );

    const loaded = loadInvoiceHistory();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe("ok");
  });

  it("removes a record by id", () => {
    const first = saveInvoiceToHistory(createInvoiceSnapshot({ invoiceNumber: "1" })).history[0];
    saveInvoiceToHistory(createInvoiceSnapshot({ invoiceNumber: "2" }));

    const next = removeInvoiceFromHistory(first.id);
    expect(next).toHaveLength(1);
    expect(next[0].data.invoiceNumber).toBe("2");
  });
});

describe("invoice draft storage", () => {
  it("saves, loads, and clears valid drafts", () => {
    const snapshot = createInvoiceSnapshot({
      items: [createSerializableItem({ productName: "Розетка" })],
    });
    expect(saveInvoiceDraft(snapshot)).toBe(true);
    expect(loadInvoiceDraft()).toEqual(snapshot);

    clearInvoiceDraft();
    expect(loadInvoiceDraft()).toBeNull();
  });

  it("returns null for malformed draft payloads", () => {
    localStorage.setItem("invoiceDraft", JSON.stringify({ fileName: "Only" }));
    expect(loadInvoiceDraft()).toBeNull();
  });
});

describe("persistGeneratedInvoice & quota handling", () => {
  it("merges unique products, saves number and history in create mode", () => {
    saveProductsToStorage(["Кабель"]);
    saveInvoiceNumber("200");

    const snapshot = createInvoiceSnapshot({
      invoiceNumber: "150",
      items: [
        createSerializableItem({ productName: "Кабель" }),
        createSerializableItem({ productName: "Автомат" }),
      ],
    });

    const result = persistGeneratedInvoice(snapshot, false);
    expect(result.quotaExceeded).toBe(false);
    expect(result.products).toEqual(["Кабель", "Автомат"]);
    expect(JSON.parse(localStorage.getItem("lastInvoiceNumber")!)).toBe("150");
    expect(result.history).toHaveLength(1);
  });

  it("keeps higher invoice number in edit mode", () => {
    saveInvoiceNumber("200");
    const snapshot = createInvoiceSnapshot({ invoiceNumber: "150" });

    const result = persistGeneratedInvoice(snapshot, true);
    expect(result.quotaExceeded).toBe(false);
    expect(JSON.parse(localStorage.getItem("lastInvoiceNumber")!)).toBe("200");
  });

  it("reports quotaExceeded when localStorage throws QuotaExceededError", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });

    const result = persistGeneratedInvoice(createInvoiceSnapshot(), false);
    expect(result.quotaExceeded).toBe(true);
    expect(result.products).toEqual([]);
    expect(result.history).toEqual([]);
  });

  it("calculates localStorage usage statistics", () => {
    saveProductsToStorage(["Товар 1", "Товар 2"]);
    saveInvoiceToHistory(createInvoiceSnapshot());

    const usage = getLocalStorageUsage();
    expect(usage.usedBytes).toBeGreaterThan(0);
    expect(usage.productsCount).toBe(2);
    expect(usage.historyCount).toBe(1);
    expect(usage.isNearLimit).toBe(false);
    expect(usage.isCritical).toBe(false);
  });
});
