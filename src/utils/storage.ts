import type {
  AppSettings,
  InvoiceSnapshot,
  PersistInvoiceResult,
  SavedInvoiceRecord,
  StorageUsageInfo,
} from "../types/invoice";
import { calculateInvoiceTotals } from "./calculations";
import { MAX_UI_SCALE, MIN_UI_SCALE } from "./uiScale";

const LAST_INVOICE_NUMBER_KEY = "lastInvoiceNumber";
const PRODUCTS_KEY = "products";
const INVOICE_HISTORY_KEY = "invoiceHistory";
const INVOICE_DRAFT_KEY = "invoiceDraft";
const APP_SETTINGS_KEY = "appSettings";

export const DEFAULT_APP_SETTINGS: AppSettings = {
  invoiceNumberStep: 43,
  defaultFileName: "Накладна",
  defaultSupplier: "Моно Електро",
  defaultBuyer: "Фізична особа",
  uiScale: 100,
};

export const MAX_HISTORY_ITEMS = 20;
// Most browsers provide ~5 MiB per origin for localStorage
export const ESTIMATED_STORAGE_QUOTA_BYTES = 5 * 1024 * 1024;
export const STORAGE_WARNING_PERCENT = 80;
export const STORAGE_CRITICAL_PERCENT = 95;

function isQuotaExceededError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === "QuotaExceededError" ||
      err.name === "NS_ERROR_DOM_QUOTA_REACHED")
  );
}

function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      console.warn(`localStorage quota exceeded when saving "${key}"`, err);
      return false;
    }
    throw err;
  }
}

function generateRandomInvoiceNumber(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(APP_SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const rawStep = Number(parsed.invoiceNumberStep);
    const invoiceNumberStep =
      Number.isInteger(rawStep) && rawStep >= 1
        ? rawStep
        : DEFAULT_APP_SETTINGS.invoiceNumberStep;

    const defaultFileName =
      typeof parsed.defaultFileName === "string" &&
      parsed.defaultFileName.trim()
        ? parsed.defaultFileName.trim()
        : DEFAULT_APP_SETTINGS.defaultFileName;

    const defaultSupplier =
      typeof parsed.defaultSupplier === "string" &&
      parsed.defaultSupplier.trim()
        ? parsed.defaultSupplier.trim()
        : DEFAULT_APP_SETTINGS.defaultSupplier;

    const defaultBuyer =
      typeof parsed.defaultBuyer === "string" && parsed.defaultBuyer.trim()
        ? parsed.defaultBuyer.trim()
        : DEFAULT_APP_SETTINGS.defaultBuyer;

    const rawScale = Number(parsed.uiScale);
    const uiScale = Number.isFinite(rawScale)
      ? Math.min(MAX_UI_SCALE, Math.max(MIN_UI_SCALE, Math.round(rawScale)))
      : DEFAULT_APP_SETTINGS.uiScale;

    return {
      invoiceNumberStep,
      defaultFileName,
      defaultSupplier,
      defaultBuyer,
      uiScale,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): boolean {
  return safeSetItem(APP_SETTINGS_KEY, JSON.stringify(settings));
}

export function loadInvoiceNumber(): string {
  try {
    const data = localStorage.getItem(LAST_INVOICE_NUMBER_KEY);
    if (!data) return generateRandomInvoiceNumber();

    const step = loadAppSettings().invoiceNumberStep;
    const parsed: unknown = JSON.parse(data);
    const raw = typeof parsed === "number" ? String(parsed) : String(parsed ?? "").trim();

    if (/^\d+$/.test(raw)) {
      const next = Number(raw) + step;
      return Number.isFinite(next) ? String(next) : generateRandomInvoiceNumber();
    }

    // Preserve alphanumeric prefix (e.g. "А-102" -> "А-145") instead of returning NaN
    const trailingNumberMatch = raw.match(/^(.*?)(\d+)$/);
    if (trailingNumberMatch) {
      const [, prefix, digits] = trailingNumberMatch;
      const next = Number(digits) + step;
      if (Number.isFinite(next)) {
        return `${prefix}${String(next).padStart(digits.length, "0")}`;
      }
    }

    return generateRandomInvoiceNumber();
  } catch {
    return generateRandomInvoiceNumber();
  }
}

function parseInvoiceNumberParts(
  raw: string
): { prefix: string; value: number } | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(.*?)(\d+)$/);
  if (!match) return null;
  const value = Number(match[2]);
  if (!Number.isFinite(value)) return null;
  return { prefix: match[1], value };
}

export function saveInvoiceNumber(number: string): boolean {
  return safeSetItem(LAST_INVOICE_NUMBER_KEY, JSON.stringify(number));
}

export function saveInvoiceNumberIfHigher(number: string): boolean {
  try {
    const existingRaw = localStorage.getItem(LAST_INVOICE_NUMBER_KEY);
    if (!existingRaw) {
      return saveInvoiceNumber(number);
    }

    const parsed: unknown = JSON.parse(existingRaw);
    const existing =
      typeof parsed === "number" ? String(parsed) : String(parsed ?? "").trim();

    const candidateParts = parseInvoiceNumberParts(number);
    const existingParts = parseInvoiceNumberParts(existing);

    if (
      candidateParts &&
      existingParts &&
      candidateParts.prefix === existingParts.prefix &&
      candidateParts.value > existingParts.value
    ) {
      return saveInvoiceNumber(number);
    }

    return true;
  } catch {
    return true;
  }
}

export function loadProductsFromStorage(): string[] {
  try {
    const data = localStorage.getItem(PRODUCTS_KEY);
    if (!data) return [];
    const parsed: unknown = JSON.parse(data);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function saveProductsToStorage(products: string[]): boolean {
  return safeSetItem(PRODUCTS_KEY, JSON.stringify(products));
}

export function clearOldProductSuggestions(fraction = 0.5): {
  products: string[];
  removedCount: number;
} {
  const current = loadProductsFromStorage();
  if (current.length === 0) {
    return { products: [], removedCount: 0 };
  }
  const removeCount = Math.max(1, Math.ceil(current.length * fraction));
  const next = current.slice(removeCount);
  saveProductsToStorage(next);
  return { products: next, removedCount: current.length - next.length };
}

export function clearAllProductSuggestions(): {
  products: string[];
  removedCount: number;
} {
  const current = loadProductsFromStorage();
  saveProductsToStorage([]);
  return { products: [], removedCount: current.length };
}

function isValidSnapshotItem(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.productName === "string" &&
    typeof item.qty === "string" &&
    typeof item.measurementUnit === "string" &&
    typeof item.price === "string" &&
    typeof item.discount === "string"
  );
}

function isValidSavedInvoiceRecord(value: unknown): value is SavedInvoiceRecord {
  if (typeof value !== "object" || value === null) return false;
  const rec = value as Record<string, unknown>;
  if (
    typeof rec.id !== "string" ||
    typeof rec.savedAt !== "string" ||
    typeof rec.totalSum !== "string" ||
    typeof rec.itemCount !== "number" ||
    !Number.isFinite(rec.itemCount) ||
    typeof rec.data !== "object" ||
    rec.data === null
  ) {
    return false;
  }

  const data = rec.data as Record<string, unknown>;
  return (
    typeof data.fileName === "string" &&
    typeof data.supplier === "string" &&
    typeof data.buyer === "string" &&
    typeof data.invoiceNumber === "string" &&
    typeof data.invoiceDate === "string" &&
    typeof data.hasDiscount === "boolean" &&
    Array.isArray(data.items) &&
    data.items.every(isValidSnapshotItem)
  );
}

export function loadInvoiceHistory(): SavedInvoiceRecord[] {
  try {
    const data = localStorage.getItem(INVOICE_HISTORY_KEY);
    if (!data) return [];
    const parsed: unknown = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidSavedInvoiceRecord)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveInvoiceToHistory(snapshot: InvoiceSnapshot): {
  history: SavedInvoiceRecord[];
  saved: boolean;
} {
  const current = loadInvoiceHistory();
  const totals = calculateInvoiceTotals(snapshot.items, snapshot.hasDiscount);
  const recordKey = `${snapshot.fileName}|${snapshot.invoiceDate}|${snapshot.invoiceNumber}`;

  const newRecord: SavedInvoiceRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: new Date().toISOString(),
    totalSum: totals.totalFinal.toFixed(2),
    itemCount: snapshot.items.length,
    data: snapshot,
  };

  // Deduplicate if user edited and re-saved the exact same invoice
  const filtered = current.filter((rec) => {
    const existingKey = `${rec.data.fileName}|${rec.data.invoiceDate}|${rec.data.invoiceNumber}`;
    return existingKey !== recordKey;
  });

  const next = [newRecord, ...filtered].slice(0, MAX_HISTORY_ITEMS);
  const saved = safeSetItem(INVOICE_HISTORY_KEY, JSON.stringify(next));
  return {
    history: saved ? next : current,
    saved,
  };
}

export function removeInvoiceFromHistory(id: string): SavedInvoiceRecord[] {
  const current = loadInvoiceHistory();
  const next = current.filter((record) => record.id !== id);
  safeSetItem(INVOICE_HISTORY_KEY, JSON.stringify(next));
  return next;
}

export function loadInvoiceDraft(): InvoiceSnapshot | null {
  try {
    const raw = localStorage.getItem(INVOICE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<InvoiceSnapshot>;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof parsed.fileName !== "string" ||
      typeof parsed.supplier !== "string" ||
      typeof parsed.buyer !== "string" ||
      typeof parsed.invoiceNumber !== "string" ||
      typeof parsed.invoiceDate !== "string" ||
      typeof parsed.hasDiscount !== "boolean" ||
      !Array.isArray(parsed.items) ||
      parsed.items.length === 0
    ) {
      return null;
    }

    return {
      fileName: parsed.fileName,
      supplier: parsed.supplier,
      buyer: parsed.buyer,
      invoiceNumber: parsed.invoiceNumber,
      invoiceDate: parsed.invoiceDate,
      hasDiscount: parsed.hasDiscount,
      items: parsed.items.map((item) => ({
        productName: String(item.productName ?? ""),
        qty: String(item.qty ?? ""),
        measurementUnit: String(item.measurementUnit ?? ""),
        price: String(item.price ?? ""),
        discount: String(item.discount ?? ""),
      })),
    };
  } catch {
    return null;
  }
}

export function saveInvoiceDraft(snapshot: InvoiceSnapshot): boolean {
  return safeSetItem(INVOICE_DRAFT_KEY, JSON.stringify(snapshot));
}

export function clearInvoiceDraft(): void {
  try {
    localStorage.removeItem(INVOICE_DRAFT_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function getLocalStorageUsage(): StorageUsageInfo {
  let usedBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key === null) continue;
      const value = localStorage.getItem(key) ?? "";
      // Strings in JS/localStorage are UTF-16 (2 bytes per code unit)
      usedBytes += (key.length + value.length) * 2;
    }
  } catch {
    usedBytes = 0;
  }

  const usagePercent = Math.min(
    100,
    +((usedBytes / ESTIMATED_STORAGE_QUOTA_BYTES) * 100).toFixed(1)
  );

  return {
    usedBytes,
    estimatedQuotaBytes: ESTIMATED_STORAGE_QUOTA_BYTES,
    usagePercent,
    productsCount: loadProductsFromStorage().length,
    historyCount: loadInvoiceHistory().length,
    isNearLimit: usagePercent >= STORAGE_WARNING_PERCENT,
    isCritical: usagePercent >= STORAGE_CRITICAL_PERCENT,
  };
}

export function persistGeneratedInvoice(
  snapshot: InvoiceSnapshot,
  isEditMode: boolean
): PersistInvoiceResult {
  const existingProducts = loadProductsFromStorage();
  const existingSet = new Set(existingProducts);
  const allProducts = [...existingProducts];

  for (const item of snapshot.items) {
    if (item.productName && !existingSet.has(item.productName)) {
      existingSet.add(item.productName);
      allProducts.push(item.productName);
    }
  }

  const productsSaved = saveProductsToStorage(allProducts);
  const numberSaved = isEditMode
    ? saveInvoiceNumberIfHigher(snapshot.invoiceNumber)
    : saveInvoiceNumber(snapshot.invoiceNumber);

  const historyResult = saveInvoiceToHistory(snapshot);
  const quotaExceeded = !productsSaved || !numberSaved || !historyResult.saved;

  return {
    products: productsSaved ? allProducts : existingProducts,
    history: historyResult.history,
    quotaExceeded,
  };
}
