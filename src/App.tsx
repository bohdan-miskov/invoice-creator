import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ConfirmModal, type ConfirmModalVariant } from "./components/ConfirmModal";
import {
  InvoiceForm,
  type ActiveLoadedBanner,
} from "./components/InvoiceForm";
import { InvoiceLoader } from "./components/InvoiceLoader";
import { SaveStatus } from "./components/SaveStatus";
import { StorageNotice } from "./components/StorageNotice";
import type {
  InvoiceFormData,
  LoadMode,
  ParsedInvoicePreview,
  ProductItem,
  ProductItemField,
  SavedInvoiceRecord,
  SaveStatusState,
  StorageUsageInfo,
} from "./types/invoice";
import {
  calculateInvoiceTotals,
  formatMoney,
  isItemEmpty,
} from "./utils/calculations";
import { generateDocx } from "./utils/docxGenerator";
import {
  clearAllProductSuggestions,
  clearOldProductSuggestions,
  getLocalStorageUsage,
  getTodayDateString,
  loadInvoiceHistory,
  loadInvoiceNumber,
  loadProductsFromStorage,
  pickSaveDirectory,
  removeInvoiceFromHistory,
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

function createInitialFormData(): InvoiceFormData {
  return {
    fileName: "Накладна",
    supplier: "Моно Електро",
    buyer: "Фізична особа",
    invoiceNumber: loadInvoiceNumber(),
    invoiceDate: getTodayDateString(),
    hasDiscount: false,
  };
}

interface PendingModalState {
  variant: ConfirmModalVariant;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
}

export function App() {
  const [formData, setFormData] = useState<InvoiceFormData>(() =>
    createInitialFormData()
  );
  const [items, setItems] = useState<ProductItem[]>(() => [createEmptyItem()]);
  const [products, setProducts] = useState<string[]>(() =>
    loadProductsFromStorage()
  );
  const [history, setHistory] = useState<SavedInvoiceRecord[]>(() =>
    loadInvoiceHistory()
  );
  const [storageUsage, setStorageUsage] = useState<StorageUsageInfo>(() =>
    getLocalStorageUsage()
  );
  const [quotaHit, setQuotaHit] = useState(false);
  const [directoryHandle, setDirectoryHandle] =
    useState<FileSystemDirectoryHandle | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatusState | null>(null);
  const [activeBanner, setActiveBanner] = useState<ActiveLoadedBanner | null>(
    null
  );
  const [modalState, setModalState] = useState<PendingModalState | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  const totals = useMemo(
    () => calculateInvoiceTotals(items, formData.hasDiscount),
    [items, formData.hasDiscount]
  );

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  function refreshStorageUsage() {
    const nextUsage = getLocalStorageUsage();
    setStorageUsage(nextUsage);
    if (!nextUsage.isCritical) {
      setQuotaHit(false);
    }
  }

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

  function deleteItemById(id: number): void {
    setItems((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((item) => item.id !== id);
    });
  }

  function handleRequestDeleteRow(item: ProductItem, index: number): void {
    if (items.length <= 1) return;

    if (isItemEmpty(item)) {
      deleteItemById(item.id);
      return;
    }

    const label = item.productName.trim() || `Позиція #${index + 1}`;
    setModalState({
      variant: "danger",
      title: "Видалити товар із накладної?",
      description: (
        <>
          <p>
            Позиція <strong>«{label}»</strong> містить заповнені дані. Після
            видалення її неможливо буде повернути.
          </p>
        </>
      ),
      confirmLabel: "Видалити товар",
      onConfirm: () => {
        deleteItemById(item.id);
        setModalState(null);
      },
    });
  }

  function handleRequestDeleteLastRow(): void {
    if (items.length <= 1) return;
    const lastIndex = items.length - 1;
    handleRequestDeleteRow(items[lastIndex], lastIndex);
  }

  function handleRequestClearForm(): void {
    setModalState({
      variant: "danger",
      title: "Очистити всю форму?",
      description: (
        <>
          <p>
            Усі введені товари, реквізити та поточні зміни буде скинуто до
            початкових значень. Цю дію неможливо скасувати.
          </p>
        </>
      ),
      confirmLabel: "Очистити форму",
      onConfirm: () => {
        setFormData(createInitialFormData());
        setItems([createEmptyItem()]);
        setActiveBanner(null);
        setModalState(null);
        showSaveStatus("Форму очищено.");
      },
    });
  }

  function applyLoadedInvoice(
    preview: ParsedInvoicePreview,
    mode: LoadMode
  ): void {
    const nextInvoiceNumber =
      mode === "duplicate" ? loadInvoiceNumber() : preview.data.invoiceNumber;
    const nextInvoiceDate =
      mode === "duplicate" ? getTodayDateString() : preview.data.invoiceDate;

    setFormData({
      fileName: preview.data.fileName,
      supplier: preview.data.supplier,
      buyer: preview.data.buyer,
      invoiceNumber: nextInvoiceNumber,
      invoiceDate: nextInvoiceDate,
      hasDiscount: preview.data.hasDiscount,
    });

    setItems(
      preview.data.items.length > 0
        ? preview.data.items.map((item) => ({
            id: nextItemId++,
            productName: item.productName,
            qty: item.qty,
            measurementUnit: item.measurementUnit,
            price: item.price,
            discount: item.discount,
          }))
        : [createEmptyItem()]
    );

    setActiveBanner({
      mode,
      invoiceNumber: preview.data.invoiceNumber || "—",
    });

    showSaveStatus(
      mode === "edit"
        ? `Накладну № ${preview.data.invoiceNumber} завантажено для редагування.`
        : `Накладну № ${preview.data.invoiceNumber} продубльовано з новим номером № ${nextInvoiceNumber}.`
    );

    document
      .getElementById("invoiceForm")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleRequestLoadInvoice(
    preview: ParsedInvoicePreview,
    mode: LoadMode,
    sourceLabel: string
  ): void {
    const isEdit = mode === "edit";
    const nextNumber = isEdit
      ? preview.data.invoiceNumber
      : loadInvoiceNumber();
    const nextDate = isEdit ? preview.data.invoiceDate : getTodayDateString();

    setModalState({
      variant: "default",
      title: isEdit
        ? "Завантажити накладну для редагування?"
        : "Дублювати накладну у форму?",
      description: (
        <>
          <p>
            Поточні дані у формі буде <strong>замінено</strong> даними{" "}
            {sourceLabel}:
          </p>
          <ul className="modal-details-list">
            <li>
              <strong>Файл:</strong> {preview.data.fileName}
            </li>
            <li>
              <strong>Покупець:</strong> {preview.data.buyer}
            </li>
            <li>
              <strong>Товарів:</strong> {preview.itemCount} на суму{" "}
              {formatMoney(parseFloat(preview.totalSum))} грн
            </li>
            <li>
              <strong>№ накладної у формі:</strong> {nextNumber || "—"}
              {!isEdit && " (новий номер)"}
            </li>
            <li>
              <strong>Дата у формі:</strong> {nextDate}
              {!isEdit && " (сьогоднішня)"}
            </li>
          </ul>
        </>
      ),
      confirmLabel: isEdit ? "Так, редагувати" : "Так, дублювати",
      onConfirm: () => {
        applyLoadedInvoice(preview, mode);
        setModalState(null);
      },
    });
  }

  function handleRequestDeleteHistory(record: SavedInvoiceRecord): void {
    setModalState({
      variant: "danger",
      title: "Видалити запис з історії?",
      description: (
        <p>
          Накладну <strong>№ {record.data.invoiceNumber}</strong> (
          {record.data.buyer}) буде видалено з історії браузера. Збережений на
          диску файл <code>.docx</code> залишиться без змін.
        </p>
      ),
      confirmLabel: "Видалити з історії",
      onConfirm: () => {
        const nextHistory = removeInvoiceFromHistory(record.id);
        setHistory(nextHistory);
        refreshStorageUsage();
        setModalState(null);
        showSaveStatus(`Накладну № ${record.data.invoiceNumber} видалено з історії.`);
      },
    });
  }

  function handleRequestClearOldSuggestions(): void {
    const removeCount = Math.max(1, Math.ceil(products.length * 0.5));
    setModalState({
      variant: "danger",
      title: "Очистити старі підказки товарів?",
      description: (
        <p>
          Буде видалено <strong>{removeCount}</strong> найстаріших із{" "}
          <strong>{products.length}</strong> збережених підказок найменувань
          товарів, щоб звільнити місце у локальному сховищі.
        </p>
      ),
      confirmLabel: "Очистити половину",
      onConfirm: () => {
        const { products: nextProducts, removedCount } =
          clearOldProductSuggestions(0.5);
        setProducts(nextProducts);
        refreshStorageUsage();
        setModalState(null);
        showSaveStatus(`Видалено ${removedCount} старих підказок товарів.`);
      },
    });
  }

  function handleRequestClearAllSuggestions(): void {
    setModalState({
      variant: "danger",
      title: "Очистити всі підказки товарів?",
      description: (
        <p>
          Усі <strong>{products.length}</strong> збережених підказок найменувань
          товарів буде повністю видалено зі сховища браузера. Цю дію неможливо
          скасувати.
        </p>
      ),
      confirmLabel: "Очистити всі",
      onConfirm: () => {
        const { products: nextProducts, removedCount } =
          clearAllProductSuggestions();
        setProducts(nextProducts);
        refreshStorageUsage();
        setModalState(null);
        showSaveStatus(`Видалено всі підказки товарів (${removedCount}).`);
      },
    });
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
    setHistory(result.history);
    if (result.quotaExceeded) {
      setQuotaHit(true);
    }
    refreshStorageUsage();
    showSaveStatus(result.message, result.isError);
  }

  return (
    <main className="app-container">
      <h1>Створення видаткової накладної</h1>

      <StorageNotice
        usage={storageUsage}
        forceShow={quotaHit}
        onClearOldSuggestions={handleRequestClearOldSuggestions}
      />

      <InvoiceLoader
        history={history}
        storageUsage={storageUsage}
        onRequestLoad={handleRequestLoadInvoice}
        onRequestDeleteHistory={handleRequestDeleteHistory}
        onRequestClearOldSuggestions={handleRequestClearOldSuggestions}
        onRequestClearAllSuggestions={handleRequestClearAllSuggestions}
      />

      <InvoiceForm
        formData={formData}
        items={items}
        products={products}
        totals={totals}
        chosenDirName={directoryHandle?.name ?? ""}
        activeBanner={activeBanner}
        onDismissBanner={() => setActiveBanner(null)}
        onFieldChange={handleFieldChange}
        onItemChange={handleItemChange}
        onAddRow={handleAddRow}
        onDeleteRow={handleRequestDeleteRow}
        onDeleteLastRow={handleRequestDeleteLastRow}
        onRequestClearForm={handleRequestClearForm}
        onChooseDirectory={handleChooseDirectory}
        onSubmit={handleSubmit}
      />

      <SaveStatus status={saveStatus} />

      <ConfirmModal
        isOpen={modalState !== null}
        variant={modalState?.variant ?? "default"}
        title={modalState?.title ?? ""}
        description={modalState?.description ?? null}
        confirmLabel={modalState?.confirmLabel ?? "Підтвердити"}
        onConfirm={() => modalState?.onConfirm()}
        onCancel={() => setModalState(null)}
      />
    </main>
  );
}
