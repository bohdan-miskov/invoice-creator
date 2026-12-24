import type { FormEvent } from "react";
import clsx from "clsx";
import {
  AlertTriangle,
  Check,
  FileDown,
  FolderOpen,
  Plus,
  RotateCcw,
  ShieldCheck,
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
import { Button } from "../Button/Button";
import { InvoiceSummary } from "../InvoiceSummary/InvoiceSummary";
import { ProductRow } from "../ProductRow/ProductRow";
import { Tooltip } from "../Tooltip/Tooltip";
import styles from "./InvoiceForm.module.css";

export interface ActiveLoadedBanner {
  mode: LoadMode;
  invoiceNumber: string;
}

interface InvoiceFormProps {
  formData: InvoiceFormData;
  defaultFileName: string;
  items: ProductItem[];
  products: string[];
  totals: InvoiceTotals;
  chosenDirName: string;
  dirPermission: PermissionState | null;
  isGenerating: boolean;
  pendingFocusItemId: number | null;
  onNameFocused: () => void;
  activeBanner: ActiveLoadedBanner | null;
  onDismissBanner: () => void;
  onFieldChange: <K extends keyof InvoiceFormData>(
    field: K,
    value: InvoiceFormData[K]
  ) => void;
  onItemChange: (id: number, field: ProductItemField, value: string) => void;
  onAddRow: () => void;
  onDuplicateRow: (id: number) => void;
  onMoveRow: (id: number, direction: "up" | "down") => void;
  onDeleteRow: (item: ProductItem, index: number) => void;
  onDeleteLastRow: () => void;
  onRequestClearForm: () => void;
  onChooseDirectory: () => void;
  onRestoreDirectoryAccess: () => void;
  onClearDirectory: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
}

export function InvoiceForm({
  formData,
  defaultFileName,
  items,
  products,
  totals,
  chosenDirName,
  dirPermission,
  isGenerating,
  pendingFocusItemId,
  onNameFocused,
  activeBanner,
  onDismissBanner,
  onFieldChange,
  onItemChange,
  onAddRow,
  onDuplicateRow,
  onMoveRow,
  onDeleteRow,
  onDeleteLastRow,
  onRequestClearForm,
  onChooseDirectory,
  onRestoreDirectoryAccess,
  onClearDirectory,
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
          <Tooltip content="Сховати підказку">
            <Button
              variant="iconClose"
              aria-label="Сховати підказку режиму"
              onClick={onDismissBanner}
            >
              <X size={16} strokeWidth={2} />
            </Button>
          </Tooltip>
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
        <span className={styles.fieldHint}>
          Сформується:{" "}
          <code>
            {formData.fileName.trim() || defaultFileName}_
            {formData.invoiceDate || "YYYY-MM-DD"}_
            {formData.invoiceNumber.trim() || "№"}.docx
          </code>
        </span>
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
      <div className={styles.field}>
        <span>Директорія збереження:</span>
        <div className={styles.directoryPickerRow}>
          <Button
            id="chooseDirBtn"
            variant="primary"
            fullWidth
            leftIcon={<FolderOpen size={17} strokeWidth={2} />}
            onClick={onChooseDirectory}
          >
            {chosenDirName ? "Змінити папку" : "Вибрати папку"}
          </Button>
          <div className={styles.directoryMeta}>
            <span
              id="chosenPathLabel"
              className={clsx(
                styles.chosenPath,
                chosenDirName &&
                  dirPermission === "prompt" &&
                  styles.chosenPathPrompt,
                chosenDirName &&
                  dirPermission === "denied" &&
                  styles.chosenPathDenied
              )}
            >
              {chosenDirName ? (
                <>
                  {dirPermission === "prompt" || dirPermission === "denied" ? (
                    <AlertTriangle size={15} strokeWidth={2} />
                  ) : (
                    <Check size={16} strokeWidth={2.4} />
                  )}
                  <span className={styles.chosenPathText}>{chosenDirName}</span>
                  {dirPermission === "prompt" && (
                    <span className={styles.chosenPathHint}>
                      (потрібне підтвердження доступу)
                    </span>
                  )}
                  {dirPermission === "denied" && (
                    <span className={styles.chosenPathHint}>
                      (доступ заборонено)
                    </span>
                  )}
                </>
              ) : (
                "(не вибрано)"
              )}
            </span>

            {chosenDirName && (
              <div className={styles.directoryActions}>
                {dirPermission === "prompt" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<ShieldCheck size={14} strokeWidth={2} />}
                    onClick={onRestoreDirectoryAccess}
                  >
                    Надати доступ
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<X size={14} strokeWidth={2} />}
                  onClick={onClearDirectory}
                >
                  Скинути
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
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
            isFirst={index === 0}
            isLast={index === items.length - 1}
            autoFocusName={item.id === pendingFocusItemId}
            onNameFocused={onNameFocused}
            onChange={onItemChange}
            onDuplicate={onDuplicateRow}
            onMove={onMoveRow}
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
          <Button
            id="addRowBtn"
            variant="primary"
            fullWidth
            leftIcon={<Plus size={17} strokeWidth={2.2} />}
            onClick={onAddRow}
          >
            Додати товар
          </Button>
        </li>
        <li>
          <Button
            id="deleteLastRowBtn"
            variant="secondary"
            fullWidth
            disabled={items.length <= 1}
            leftIcon={<Trash2 size={16} strokeWidth={2} />}
            onClick={onDeleteLastRow}
          >
            Видалити останній товар
          </Button>
        </li>
        <li>
          <Button
            id="clearFormBtn"
            variant="dangerOutline"
            fullWidth
            leftIcon={<RotateCcw size={16} strokeWidth={2} />}
            onClick={onRequestClearForm}
          >
            Очистити форму
          </Button>
        </li>
      </ul>

      <InvoiceSummary totals={totals} hasDiscount={formData.hasDiscount} />

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        isLoading={isGenerating}
        leftIcon={<FileDown size={18} strokeWidth={2} />}
      >
        {isGenerating ? "Створюємо DOCX..." : "Створити DOCX"}
      </Button>
    </form>
  );
}
