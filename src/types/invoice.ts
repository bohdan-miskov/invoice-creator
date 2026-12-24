export interface InvoiceFormData {
  fileName: string;
  supplier: string;
  buyer: string;
  invoiceNumber: string;
  invoiceDate: string;
  hasDiscount: boolean;
}

export interface ProductItem {
  id: number;
  productName: string;
  qty: string;
  measurementUnit: string;
  price: string;
  discount: string;
}

export type ProductItemField = Exclude<keyof ProductItem, "id">;

export interface SerializableProductItem {
  productName: string;
  qty: string;
  measurementUnit: string;
  price: string;
  discount: string;
}

export interface InvoiceSnapshot extends InvoiceFormData {
  items: SerializableProductItem[];
}

export interface SavedInvoiceRecord {
  id: string;
  savedAt: string;
  totalSum: string;
  itemCount: number;
  data: InvoiceSnapshot;
}

export interface ParsedInvoicePreview {
  sourceName: string;
  totalSum: string;
  itemCount: number;
  data: InvoiceSnapshot;
}

export type LoadMode = "edit" | "duplicate";

export interface SaveStatusState {
  message: string;
  isError: boolean;
}

export interface StorageUsageInfo {
  usedBytes: number;
  estimatedQuotaBytes: number;
  usagePercent: number;
  productsCount: number;
  historyCount: number;
  isNearLimit: boolean;
  isCritical: boolean;
}

export interface RowTotals {
  hasValues: boolean;
  sumBeforeDiscount: number;
  discountAmount: number;
  sumFinal: number;
}

export interface InvoiceTotals {
  validRowsCount: number;
  totalBeforeDiscount: number;
  totalDiscount: number;
  totalFinal: number;
}

export interface DocxRowData {
  no: number;
  productName: string;
  qty: number;
  msU: string;
  price: string;
  sumAll: string;
  disc?: string;
  sumDisc?: string;
}

export interface DocxTemplateData {
  supplier: string;
  buyer: string;
  invoiceNumber: string;
  invoiceDate: string;
  items: DocxRowData[];
  length: number;
  total: string;
  totalWithWords: string;
  tDisc?: string;
  totalS?: string;
}

export interface GenerateDocxParams extends InvoiceFormData {
  items: ProductItem[];
  directoryHandle: FileSystemDirectoryHandle | null;
  isEditMode?: boolean;
}

export interface AppSettings {
  invoiceNumberStep: number;
  defaultFileName: string;
  defaultSupplier: string;
  defaultBuyer: string;
  uiScale: number;
}

export interface GenerateDocxResult extends SaveStatusState {
  success: boolean;
  products: string[];
  history: SavedInvoiceRecord[];
  quotaExceeded: boolean;
}
