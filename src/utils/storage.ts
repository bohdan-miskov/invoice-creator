import { saveAs } from "file-saver";
import type { SaveStatusState } from "../types/invoice";

export function getTodayDateString(): string {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function loadInvoiceNumber(): string {
  const data = localStorage.getItem("lastInvoiceNumber");
  return data
    ? String(Number(JSON.parse(data)) + 43)
    : String(Math.floor(100000 + Math.random() * 900000));
}

export function saveInvoiceNumber(number: string): void {
  localStorage.setItem("lastInvoiceNumber", JSON.stringify(number));
}

export function loadProductsFromStorage(): string[] {
  const data = localStorage.getItem("products");
  return data ? (JSON.parse(data) as string[]) : [];
}

export function saveProductsToStorage(products: string[]): void {
  localStorage.setItem("products", JSON.stringify(products));
}

export async function pickSaveDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!window.showDirectoryPicker) {
    throw new Error("File System Access API is not supported in this browser.");
  }
  const handle = await window.showDirectoryPicker();
  localStorage.setItem("saveDirName", handle.name);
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
