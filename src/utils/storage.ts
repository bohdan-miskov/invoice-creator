import { saveAs } from "file-saver";
import type {
  InvoiceSnapshot,
  SavedInvoiceRecord,
  SaveStatusState,
  StorageUsageInfo,
} from "../types/invoice";
import { calculateInvoiceTotals } from "./calculations";

const LAST_INVOICE_NUMBER_KEY = "lastInvoiceNumber";
const PRODUCTS_KEY = "products";
const SAVE_DIR_NAME_KEY = "saveDirName";
const INVOICE_HISTORY_KEY = "invoiceHistory";

export const MAX_HISTORY_ITEMS = 10;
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

export function getTodayDateString(): string {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function loadInvoiceNumber(): string {
  try {
    const data = localStorage.getItem(LAST_INVOICE_NUMBER_KEY);
    return data
      ? String(Number(JSON.parse(data)) + 43)
      : String(Math.floor(100000 + Math.random() * 900000));
  } catch {
    return String(Math.floor(100000 + Math.random() * 900000));
  }
}

export function saveInvoiceNumber(number: string): boolean {
  return safeSetItem(LAST_INVOICE_NUMBER_KEY, JSON.stringify(number));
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

export function loadInvoiceHistory(): SavedInvoiceRecord[] {
  try {
    const data = localStorage.getItem(INVOICE_HISTORY_KEY);
    if (!data) return [];
    const parsed: unknown = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_HISTORY_ITEMS) as SavedInvoiceRecord[];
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

export async function pickSaveDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!window.showDirectoryPicker) {
    throw new Error("File System Access API is not supported in this browser.");
  }
  const handle = await window.showDirectoryPicker();
  safeSetItem(SAVE_DIR_NAME_KEY, handle.name);
  return handle;
}

export async function saveBlobToTarget(
  blob: Blob,
  fileName: string,
  directoryHandle: FileSystemDirectoryHandle | null
): Promise<SaveStatusState> {
  if (!directoryHandle) {
    saveAs(blob, fileName);
    return {
      message: `Файл "${fileName}" збережено локально.`,
      isError: false,
    };
  }

  const fileHandle = await directoryHandle.getFileHandle(fileName, {
    create: true,
  });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();

  return {
    message: `Файл "${fileName}" успішно збережено в директорії "${directoryHandle.name}".`,
    isError: false,
  };
}
