import { useEffect, useRef, useState, type FormEvent } from "react";
import { Settings } from "lucide-react";
import { Toaster, toast } from "sonner";
import { Button } from "./components/Button/Button";
import { ConfirmModal } from "./components/ConfirmModal/ConfirmModal";
import { InvoiceForm } from "./components/InvoiceForm/InvoiceForm";
import { InvoiceLoader } from "./components/InvoiceLoader/InvoiceLoader";
import { SettingsModal } from "./components/SettingsModal/SettingsModal";
import { StorageNotice } from "./components/StorageNotice/StorageNotice";
import { useConfirmModal } from "./hooks/useConfirmModal";
import { useDisableNumberScroll } from "./hooks/useDisableNumberScroll";
import { useInvoiceForm } from "./hooks/useInvoiceForm";
import { useInvoiceStorage } from "./hooks/useInvoiceStorage";
import { useSaveDirectory } from "./hooks/useSaveDirectory";
import type {
  AppSettings,
  LoadMode,
  ParsedInvoicePreview,
  ProductItem,
  SavedInvoiceRecord,
} from "./types/invoice";
import { formatMoney, isItemEmpty } from "./utils/calculations";
import { getTodayDateString } from "./utils/date";
import { buildInvoiceDocx } from "./utils/docxGenerator";
import {
  isDirectoryPickerSupported,
  saveBlobToTarget,
} from "./utils/fileSystem";
import {
  loadAppSettings,
  loadInvoiceNumber,
  persistGeneratedInvoice,
  saveAppSettings,
} from "./utils/storage";
import { applyUiScale } from "./utils/uiScale";
import styles from "./App.module.css";

export function App() {
  const { modalState, isModalOpen, openModal, closeModal } = useConfirmModal();
  const {
    products,
    history,
    storageUsage,
    quotaHit,
    refreshStorageUsage,
    syncAfterGeneration,
    deleteHistoryRecord,
    clearOldSuggestions,
    clearAllSuggestions,
  } = useInvoiceStorage();

  const {
    formData,
    items,
    totals,
    restoredDraft,
    pendingFocusItemId,
    clearPendingFocus,
    activeBanner,
    setActiveBanner,
    handleFieldChange,
    handleItemChange,
    handleAddRow,
    handleDuplicateRow,
    handleMoveRow,
    deleteItemById,
    resetForm,
    applyLoadedInvoice,
  } = useInvoiceForm(refreshStorageUsage);

  const draftToastShownRef = useRef(false);

  // Notify once if an unsaved draft was restored from localStorage
  useEffect(() => {
    if (restoredDraft && !draftToastShownRef.current) {
      draftToastShownRef.current = true;
      toast.info("Відновлено незбережену чернетку з попередньої сесії.");
    }
  }, [restoredDraft]);

  useDisableNumberScroll();

  const {
    directoryName,
    permission: dirPermission,
    chooseDirectory,
    restoreAccess,
    clearDirectory,
    ensureWriteAccess,
  } = useSaveDirectory();
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewResetKey, setPreviewResetKey] = useState(0);
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadAppSettings()
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    applyUiScale(settings.uiScale);
  }, [settings.uiScale]);

  function handleSaveSettings(nextSettings: AppSettings): void {
    const saved = saveAppSettings(nextSettings);
    setSettings(nextSettings);
    setIsSettingsOpen(false);
    refreshStorageUsage();
    if (saved) {
      toast.success("Налаштування збережено.");
    } else {
      toast.warning(
        "Не вдалося зберегти налаштування через переповнене сховище браузера."
      );
    }
  }

  function handleRequestDeleteRow(item: ProductItem, index: number): void {
    if (items.length <= 1) return;

    if (isItemEmpty(item)) {
      deleteItemById(item.id);
      return;
    }

    const label = item.productName.trim() || `Позиція #${index + 1}`;
    openModal({
      variant: "danger",
      title: "Видалити товар із накладної?",
      description: (
        <p>
          Позиція <strong>«{label}»</strong> містить заповнені дані. Після
          видалення її неможливо буде повернути.
        </p>
      ),
      confirmLabel: "Видалити товар",
      onConfirm: () => {
        deleteItemById(item.id);
        closeModal();
      },
    });
  }

  function handleRequestDeleteLastRow(): void {
    if (items.length <= 1) return;
    const lastIndex = items.length - 1;
    handleRequestDeleteRow(items[lastIndex], lastIndex);
  }

  function handleRequestClearForm(): void {
    openModal({
      variant: "danger",
      title: "Очистити всю форму?",
      description: (
        <p>
          Усі введені товари, реквізити, чернетку та поточні зміни буде скинуто
          до початкових значень. Цю дію неможливо скасувати.
        </p>
      ),
      confirmLabel: "Очистити форму",
      onConfirm: () => {
        resetForm();
        closeModal();
        toast.success("Форму очищено.");
      },
    });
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

    openModal({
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
          <ul className={styles.modalDetailsList}>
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
        const appliedNumber = applyLoadedInvoice(preview, mode);
        setPreviewResetKey((prev) => prev + 1);
        closeModal();
        toast.success(
          isEdit
            ? `Накладну № ${preview.data.invoiceNumber} завантажено для редагування.`
            : `Накладну № ${preview.data.invoiceNumber} продубльовано з новим номером № ${appliedNumber}.`
        );
        document
          .getElementById("invoiceForm")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      },
    });
  }

  function handleRequestDeleteHistory(record: SavedInvoiceRecord): void {
    openModal({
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
        deleteHistoryRecord(record.id);
        closeModal();
        toast.success(
          `Накладну № ${record.data.invoiceNumber} видалено з історії.`
        );
      },
    });
  }

  function handleRequestClearOldSuggestions(): void {
    const removeCount = Math.max(1, Math.ceil(products.length * 0.5));
    openModal({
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
        const removedCount = clearOldSuggestions();
        closeModal();
        toast.success(`Видалено ${removedCount} старих підказок товарів.`);
      },
    });
  }

  function handleRequestClearAllSuggestions(): void {
    openModal({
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
        const removedCount = clearAllSuggestions();
        closeModal();
        toast.success(`Видалено всі підказки товарів (${removedCount}).`);
      },
    });
  }

  async function handleChooseDirectory(): Promise<void> {
    if (!isDirectoryPickerSupported()) {
      toast.warning(
        "Цей браузер не підтримує вибір папки збереження. Файл буде завантажено стандартно у папку «Завантаження»."
      );
      return;
    }

    try {
      const { handle, persisted } = await chooseDirectory();
      if (persisted) {
        toast.success(`Обрано папку збереження: "${handle.name}".`);
      } else {
        toast.warning(
          `Обрано папку "${handle.name}", але браузер не дозволив зберегти її між перезавантаженнями.`
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      console.warn("Помилка вибору директорії:", err);
      toast.error("Не вдалося вибрати папку збереження.");
    }
  }

  async function handleRestoreDirectoryAccess(): Promise<void> {
    const nextPermission = await restoreAccess();
    if (nextPermission === "granted") {
      toast.success(`Доступ до папки "${directoryName}" відновлено.`);
    } else {
      toast.warning(
        `Доступ до папки "${directoryName}" не надано. Файли завантажуватимуться стандартно.`
      );
    }
  }

  async function handleClearDirectory(): Promise<void> {
    await clearDirectory();
    toast.success("Папку збереження скинуто. Файли завантажуватимуться стандартно.");
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    if (isGenerating) return;

    setIsGenerating(true);
    try {
      const access = await ensureWriteAccess();
      if (access.fallbackUsed && access.deniedName) {
        toast.warning(
          `Немає доступу до папки "${access.deniedName}" — файл буде завантажено стандартно у «Завантаження».`
        );
      }

      const built = await buildInvoiceDocx({
        ...formData,
        items,
      });

      const status = await saveBlobToTarget(
        built.blob,
        built.finalFileName,
        access.handle
      );

      const persisted = persistGeneratedInvoice(
        built.snapshot,
        activeBanner?.mode === "edit"
      );

      syncAfterGeneration(
        persisted.products,
        persisted.history,
        persisted.quotaExceeded
      );

      if (persisted.quotaExceeded) {
        toast.warning(
          `${status.message} Увага: сховище браузера переповнене — накладну не вдалося зберегти в історію. Форму не очищено, щоб ви не втратили дані.`
        );
      } else {
        resetForm();
        toast.success(status.message);
      }
    } catch (err) {
      console.error("Помилка при створенні або збереженні DOCX:", err);
      const detail =
        err instanceof Error
          ? err.message
          : "Невідома помилка при створенні файлу.";
      toast.error(`Помилка при створенні файлу: ${detail}`);
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <main className={styles.container}>
      <header className={styles.pageHeader}>
        <h1 className={styles.title}>Створення видаткової накладної</h1>
        <Button
          variant="secondary"
          size="sm"
          className={styles.settingsBtn}
          leftIcon={<Settings size={15} strokeWidth={2} />}
          onClick={() => setIsSettingsOpen(true)}
        >
          Налаштування
        </Button>
      </header>

      <StorageNotice
        usage={storageUsage}
        forceShow={quotaHit}
        onClearOldSuggestions={handleRequestClearOldSuggestions}
      />

      <InvoiceLoader
        history={history}
        storageUsage={storageUsage}
        previewResetKey={previewResetKey}
        onRequestLoad={handleRequestLoadInvoice}
        onRequestDeleteHistory={handleRequestDeleteHistory}
        onRequestClearOldSuggestions={handleRequestClearOldSuggestions}
        onRequestClearAllSuggestions={handleRequestClearAllSuggestions}
      />

      <InvoiceForm
        formData={formData}
        defaultFileName={settings.defaultFileName}
        items={items}
        products={products}
        totals={totals}
        chosenDirName={directoryName}
        dirPermission={dirPermission}
        isGenerating={isGenerating}
        pendingFocusItemId={pendingFocusItemId}
        onNameFocused={clearPendingFocus}
        activeBanner={activeBanner}
        onDismissBanner={() => setActiveBanner(null)}
        onFieldChange={handleFieldChange}
        onItemChange={handleItemChange}
        onAddRow={handleAddRow}
        onDuplicateRow={handleDuplicateRow}
        onMoveRow={handleMoveRow}
        onDeleteRow={handleRequestDeleteRow}
        onDeleteLastRow={handleRequestDeleteLastRow}
        onRequestClearForm={handleRequestClearForm}
        onChooseDirectory={handleChooseDirectory}
        onRestoreDirectoryAccess={handleRestoreDirectoryAccess}
        onClearDirectory={handleClearDirectory}
        onSubmit={handleSubmit}
      />

      <Toaster position="top-right" richColors closeButton duration={5000} />

      <ConfirmModal
        isOpen={isModalOpen && modalState !== null}
        variant={modalState?.variant ?? "default"}
        title={modalState?.title ?? ""}
        description={modalState?.description ?? null}
        confirmLabel={modalState?.confirmLabel ?? "Підтвердити"}
        onConfirm={() => modalState?.onConfirm()}
        onCancel={closeModal}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        onSave={handleSaveSettings}
        onClose={() => setIsSettingsOpen(false)}
      />
    </main>
  );
}
