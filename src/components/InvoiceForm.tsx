import type { FormEvent } from "react";
import type {
  InvoiceFormData,
  ProductItem,
  ProductItemField,
} from "../types/invoice";
import { ProductRow } from "./ProductRow";

interface InvoiceFormProps {
  formData: InvoiceFormData;
  items: ProductItem[];
  products: string[];
  chosenDirName: string;
  onFieldChange: <K extends keyof InvoiceFormData>(
    field: K,
    value: InvoiceFormData[K]
  ) => void;
  onItemChange: (id: number, field: ProductItemField, value: string) => void;
  onAddRow: () => void;
  onDeleteLastRow: () => void;
  onChooseDirectory: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

export function InvoiceForm({
  formData,
  items,
  products,
  chosenDirName,
  onFieldChange,
  onItemChange,
  onAddRow,
  onDeleteLastRow,
  onChooseDirectory,
  onSubmit,
}: InvoiceFormProps) {
  return (
    <form id="invoiceForm" onSubmit={onSubmit}>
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
        <button type="button" id="chooseDirBtn" onClick={onChooseDirectory}>
          Вибрати папку
        </button>
        <span id="chosenPathLabel">
          {chosenDirName ? `✓ ${chosenDirName}` : "(не вибрано)"}
        </span>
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
        {items.map((item) => (
          <ProductRow
            key={item.id}
            item={item}
            hasDiscount={formData.hasDiscount}
            onChange={onItemChange}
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
            onClick={onDeleteLastRow}
          >
            Видалити останній товар
          </button>
        </li>
      </ul>
      <button type="submit">Створити DOCX</button>
    </form>
  );
}
