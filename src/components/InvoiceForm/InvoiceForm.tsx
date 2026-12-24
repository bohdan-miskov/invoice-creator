import type { FormEvent } from "react";
import clsx from "clsx";
import {
  Check,
  FileDown,
  FolderOpen,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type {
  InvoiceFormData,
  InvoiceTotals,
  LoadMode,
  ProductItem,
  ProductItemField,
} from "../../types/invoice";
import { InvoiceSummary } from "../InvoiceSummary";
import { ProductRow } from "../ProductRow";
import btn from "../../styles/buttons.module.css";
import styles from "./InvoiceForm.module.css";

export interface ActiveLoadedBanner {
  mode: LoadMode;
  invoiceNumber: string;
}

interface InvoiceFormProps {
  formData: InvoiceFormData;
  items: ProductItem[];
  products: string[];
  totals: InvoiceTotals;
  chosenDirName: string;
  activeBanner: ActiveLoadedBanner | null;
  onDismissBanner: () => void;
  onFieldChange: <K extends keyof InvoiceFormData>(
    field: K,
    value: InvoiceFormData[K]
  ) => void;
  onItemChange: (id: number, field: ProductItemField, value: string) => void;
  onAddRow: () => void;
  onDeleteRow: (item: ProductItem, index: number) => void;
  onDeleteLastRow: () => void;
  onRequestClearForm: () => void;
  onChooseDirectory: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

export function InvoiceForm({
  formData,
  items,
  products,
  totals,
  chosenDirName,
  activeBanner,
  onDismissBanner,
  onFieldChange,
  onItemChange,
  onAddRow,
  onDeleteRow,
  onDeleteLastRow,
  onRequestClearForm,
  onChooseDirectory,
  onSubmit,
}: InvoiceFormProps) {
  return (
    <form id="invoiceForm" className={styles.form} onSubmit={onSubmit}>
      {activeBanner && (
        <div
          className={clsx(
            styles.modeBanner,
            activeBanner.mode === "edit"
              ? styles.modeBannerEdit
              : styles.modeBannerDuplicate
          )}
        >
          <span>
            {activeBanner.mode === "edit"
              ? `Режим редагування: завантажено накладну № ${activeBanner.invoiceNumber} (номер і дата збережені).`
              : `Режим дублювання: скопійовано накладну № ${activeBanner.invoiceNumber} (підставлено новий номер і сьогоднішню дату).`}
          </span>
          <button
            type="button"
            className={btn.iconClose}
            aria-label="Сховати підказку режиму"
            onClick={onDismissBanner}
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>
      )}

      <label className={styles.field}>
        Ім&apos;я файлу:
        <input
          name="fileName"
          placeholder="Ім'я файлу"
          value={formData.fileName}
          onChange={(e) => onFieldChange("fileName", e.target.value)}
          required
        />
      </label>
      <label className={styles.field}>
        Постачальник:
        <input
          name="supplier"
          placeholder="Постачальник"
          value={formData.supplier}
          onChange={(e) => onFieldChange("supplier", e.target.value)}
          required
        />
      </label>
      <label className={styles.field}>
        Покупець:
        <input
          name="buyer"
          placeholder="Покупець"
          value={formData.buyer}
          onChange={(e) => onFieldChange("buyer", e.target.value)}
          required
        />
      </label>
      <label className={styles.field}>
        № накладної:
        <input
          name="invoiceNumber"
          placeholder="Номер"
          value={formData.invoiceNumber}
          onChange={(e) => onFieldChange("invoiceNumber", e.target.value)}
          required
        />
      </label>
      <label className={styles.field}>
        Дата:
        <input
          name="invoiceDate"
          type="date"
          id="invoiceDate"
          value={formData.invoiceDate}
          onChange={(e) => onFieldChange("invoiceDate", e.target.value)}
          required
        />
      </label>
      <label className={styles.field}>
        Директорія збереження:
        <div className={styles.directoryPickerRow}>
          <button
            type="button"
            id="chooseDirBtn"
            className={btn.primary}
            onClick={onChooseDirectory}
          >
            <FolderOpen size={17} strokeWidth={2} />
            Вибрати папку
          </button>
          <span id="chosenPathLabel" className={styles.chosenPath}>
            {chosenDirName ? (
              <>
                <Check size={16} strokeWidth={2.4} />
                {chosenDirName}
              </>
            ) : (
              "(не вибрано)"
            )}
          </span>
        </div>
      </label>
      <label className={styles.checkboxWrapper}>
        <input
          type="checkbox"
          id="hasDiscountCheckbox"
          name="hasDiscount"
          checked={formData.hasDiscount}
          onChange={(e) => onFieldChange("hasDiscount", e.target.checked)}
        />
        <span>Додати колонку знижки</span>
      </label>

      <h3 className={styles.sectionTitle}>Товари</h3>
      <div id="items" className={styles.itemsList}>
        {items.map((item, index) => (
          <ProductRow
            key={item.id}
            index={index}
            item={item}
            hasDiscount={formData.hasDiscount}
            canDelete={items.length > 1}
            onChange={onItemChange}
            onRequestDelete={onDeleteRow}
          />
        ))}
      </div>

      <datalist id="products">
        {products.map((product) => (
          <option key={product} value={product} />
        ))}
      </datalist>

      <ul className={styles.operationBtnList}>
        <li>
          <button
            type="button"
            id="addRowBtn"
            className={btn.primary}
            onClick={onAddRow}
          >
            <Plus size={17} strokeWidth={2.2} />
            Додати товар
          </button>
        </li>
        <li>
          <button
            type="button"
            id="deleteLastRowBtn"
            className={btn.secondary}
            disabled={items.length <= 1}
            onClick={onDeleteLastRow}
          >
            <Trash2 size={16} strokeWidth={2} />
            Видалити останній товар
          </button>
        </li>
        <li>
          <button
            type="button"
            id="clearFormBtn"
            className={btn.dangerOutline}
            onClick={onRequestClearForm}
          >
            <RotateCcw size={16} strokeWidth={2} />
            Очистити форму
          </button>
        </li>
      </ul>

      <InvoiceSummary totals={totals} hasDiscount={formData.hasDiscount} />

      <button type="submit" className={clsx(btn.primary, styles.submitBtn)}>
        <FileDown size={18} strokeWidth={2} />
        Створити DOCX
      </button>
    </form>
  );
}
