import { useEffect, useRef, useState, type FormEvent } from "react";
import { InvoiceForm } from "./components/InvoiceForm";
import { SaveStatus } from "./components/SaveStatus";
import type {
  InvoiceFormData,
  ProductItem,
  ProductItemField,
  SaveStatusState,
} from "./types/invoice";
import { generateDocx } from "./utils/docxGenerator";
import {
  getTodayDateString,
  loadInvoiceNumber,
  loadProductsFromStorage,
  pickSaveDirectory,
} from "./utils/storage";

let nextItemId = 1;

function createEmptyItem(): ProductItem {
  return {
    id: nextItemId++,
    productName: "",
    qty: "",
    measurementUnit: "",
    price: "",
    discount: "",
  };
}

export function App() {
  const [formData, setFormData] = useState<InvoiceFormData>(() => ({
    fileName: "Накладна",
    supplier: "Моно Електро",
    buyer: "Фізична особа",
    invoiceNumber: loadInvoiceNumber(),
    invoiceDate: getTodayDateString(),
    hasDiscount: false,
  }));
  const [items, setItems] = useState<ProductItem[]>(() => [createEmptyItem()]);
  const [products, setProducts] = useState<string[]>(() =>
    loadProductsFromStorage()
  );
  const [directoryHandle, setDirectoryHandle] =
    useState<FileSystemDirectoryHandle | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatusState | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  function showSaveStatus(message: string, isError = false): void {
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    setSaveStatus({ message, isError });
    statusTimerRef.current = window.setTimeout(() => {
      setSaveStatus(null);
    }, 5000);
  }

  function handleFieldChange<K extends keyof InvoiceFormData>(
    field: K,
    value: InvoiceFormData[K]
  ): void {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  function handleItemChange(
    id: number,
    field: ProductItemField,
    value: string
  ): void {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  function handleAddRow(): void {
    setItems((prev) => [...prev, createEmptyItem()]);
  }

  function handleDeleteLastRow(): void {
    setItems((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }

  async function handleChooseDirectory(): Promise<void> {
    try {
      const handle = await pickSaveDirectory();
      setDirectoryHandle(handle);
    } catch (err) {
      console.warn("Вибір директорії скасовано", err);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const result = await generateDocx({
      ...formData,
      items,
      directoryHandle,
    });
    setProducts(result.products);
    showSaveStatus(result.message, result.isError);
  }

  return (
    <>
      <h1>Створення видаткової накладної</h1>
      <InvoiceForm
        formData={formData}
        items={items}
        products={products}
        chosenDirName={directoryHandle?.name ?? ""}
        onFieldChange={handleFieldChange}
        onItemChange={handleItemChange}
        onAddRow={handleAddRow}
        onDeleteLastRow={handleDeleteLastRow}
        onChooseDirectory={handleChooseDirectory}
        onSubmit={handleSubmit}
      />
      <SaveStatus status={saveStatus} />
    </>
  );
}
