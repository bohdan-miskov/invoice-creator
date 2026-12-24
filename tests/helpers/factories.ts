import { vi } from "vitest";
import type {
  InvoiceSnapshot,
  ProductItem,
  SavedInvoiceRecord,
  SerializableProductItem,
} from "../../src/types/invoice";

export function createProductItem(
  overrides: Partial<ProductItem> = {}
): ProductItem {
  return {
    id: 1,
    productName: "Кабель ВВГ 3x2.5",
    qty: "10",
    measurementUnit: "м",
    price: "50",
    discount: "",
    ...overrides,
  };
}

export function createSerializableItem(
  overrides: Partial<SerializableProductItem> = {}
): SerializableProductItem {
  return {
    productName: "Кабель ВВГ 3x2.5",
    qty: "10",
    measurementUnit: "м",
    price: "50",
    discount: "",
    ...overrides,
  };
}

export function createInvoiceSnapshot(
  overrides: Partial<InvoiceSnapshot> = {}
): InvoiceSnapshot {
  return {
    fileName: "Накладна",
    supplier: "Моно Електро",
    buyer: "Фізична особа",
    invoiceNumber: "100",
    invoiceDate: "2026-12-24",
    hasDiscount: false,
    items: [createSerializableItem()],
    ...overrides,
  };
}

export function createSavedRecord(
  overrides: Partial<SavedInvoiceRecord> = {}
): SavedInvoiceRecord {
  const data = overrides.data ?? createInvoiceSnapshot();
  return {
    id: "rec-1",
    savedAt: "2026-12-24T10:00:00.000Z",
    totalSum: "500.00",
    itemCount: data.items.length,
    ...overrides,
    data,
  };
}

export interface MockFileHandle {
  createWritable: ReturnType<typeof vi.fn>;
  written: Blob[];
  closed: boolean;
}

export function createMockDirectoryHandle(
  name = "Invoices",
  options: {
    existingFiles?: string[];
    queryPermission?: PermissionState;
    requestPermission?: PermissionState;
  } = {}
) {
  const existing = new Set(options.existingFiles ?? []);
  const files = new Map<string, MockFileHandle>();

  const getFileHandle = vi.fn(
    async (fileName: string, opts?: { create?: boolean }) => {
      if (!opts?.create) {
        if (existing.has(fileName) || files.has(fileName)) {
          return { name: fileName } as unknown as FileSystemFileHandle;
        }
        throw new DOMException("File not found", "NotFoundError");
      }

      const written: Blob[] = [];
      const mockFile: MockFileHandle = {
        written,
        closed: false,
        createWritable: vi.fn(async () => ({
          write: vi.fn(async (data: Blob) => {
            written.push(data);
          }),
          close: vi.fn(async () => {
            mockFile.closed = true;
          }),
        })),
      };
      files.set(fileName, mockFile);
      existing.add(fileName);
      return mockFile as unknown as FileSystemFileHandle;
    }
  );

  const handle = {
    name,
    kind: "directory" as const,
    getFileHandle,
    queryPermission: vi.fn(
      async () => options.queryPermission ?? ("granted" as PermissionState)
    ),
    requestPermission: vi.fn(
      async () => options.requestPermission ?? ("granted" as PermissionState)
    ),
  };

  return {
    handle: handle as unknown as FileSystemDirectoryHandle,
    mocks: handle,
    files,
  };
}
