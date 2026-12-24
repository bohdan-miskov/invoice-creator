import type { FormEvent } from "react";
import type {
  InvoiceFormData,
  InvoiceTotals,
  LoadMode,
  ProductItem,
  ProductItemField,
} from "../types/invoice";
import { InvoiceSummary } from "./InvoiceSummary";
import { ProductRow } from "./ProductRow";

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
    <form id="invoiceForm" className="invoice-form-card" onSubmit={onSubmit}>
      {activeBanner && (
        <div
          className={`mode-banner ${
            activeBanner.mode === "edit"
              ? "mode-banner--edit"
              : "mode-banner--duplicate"
          }`}
        >
          <span>
            {activeBanner.mode === "edit"
              ? `Режим редагування: завантажено накладну № ${activeBanner.invoiceNumber} (номер і дата збережені).`
              : `Режим дублювання: скопійовано накладну № ${activeBanner.invoiceNumber} (підставлено новий номер і сьогоднішню дату).`}
          </span>
          <button
            type="button"
            className="btn-icon-close"
            aria-label="Сховати підказку режиму"
            onClick={onDismissBanner}
          >
            ×
          </button>
        </div>
      )}

      <label>
        Ім&apos;я файлу:
        <input
          name="fileName"
          placeholder="Ім'я файлу"
          value={formData.fileName}
          onChange={(e) => onFieldChange("fileName", e.target.value)}
          required
        />
      </label>
      <label>
        Постачальник:
        <input
          name="supplier"
          placeholder="Постачальник"
          value={formData.supplier}
          onChange={(e) => onFieldChange("supplier", e.target.value)}
          required
        />
      </label>
      <label>
        Покупець:
        <input
          name="buyer"
          placeholder="Покупець"
          value={formData.buyer}
          onChange={(e) => onFieldChange("buyer", e.target.value)}
          required
        />
      </label>
      <label>
        № накладної:
        <input
          name="invoiceNumber"
          placeholder="Номер"
          value={formData.invoiceNumber}
          onChange={(e) => onFieldChange("invoiceNumber", e.target.value)}
          required
        />
      </label>
      <label>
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
      <label>
        Директорія збереження:
        <div className="directory-picker-row">
          <button type="button" id="chooseDirBtn" onClick={onChooseDirectory}>
            Вибрати папку
          </button>
          <span id="chosenPathLabel">
            {chosenDirName ? `✓ ${chosenDirName}` : "(не вибрано)"}
          </span>
        </div>
      </label>
      <label className="checkbox-wrapper">
        <input
          type="checkbox"
          id="hasDiscountCheckbox"
          name="hasDiscount"
          checked={formData.hasDiscount}
          onChange={(e) => onFieldChange("hasDiscount", e.target.checked)}
        />
        <span>Додати колонку знижки</span>
      </label>

      <h3>Товари</h3>
      <div id="items">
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

      <ul className="operation-btn-list">
        <li>
          <button type="button" id="addRowBtn" onClick={onAddRow}>
            Додати товар
          </button>
        </li>
        <li>
          <button
            type="button"
            id="deleteLastRowBtn"
            className="btn-secondary"
            disabled={items.length <= 1}
            onClick={onDeleteLastRow}
          >
            Видалити останній товар
          </button>
        </li>
        <li>
          <button
            type="button"
            id="clearFormBtn"
            className="btn-danger-outline"
            onClick={onRequestClearForm}
          >
            Очистити форму
          </button>
        </li>
      </ul>

      <InvoiceSummary totals={totals} hasDiscount={formData.hasDiscount} />

      <button type="submit" className="btn-submit">
        Створити DOCX
      </button>
    </form>
  );
}
