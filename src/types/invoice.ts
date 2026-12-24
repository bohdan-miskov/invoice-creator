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

export interface SaveStatusState {
  message: string;
  isError: boolean;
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
}

export interface GenerateDocxResult extends SaveStatusState {
  products: string[];
}
