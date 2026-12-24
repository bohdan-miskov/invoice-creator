import clsx from "clsx";
import { X } from "lucide-react";
import type { ProductItem, ProductItemField } from "../../types/invoice";
import { calculateRowTotals, formatMoney } from "../../utils/calculations";
import { Button } from "../Button/Button";
import styles from "./ProductRow.module.css";

interface ProductRowProps {
  index: number;
  item: ProductItem;
  hasDiscount: boolean;
  canDelete: boolean;
  onChange: (id: number, field: ProductItemField, value: string) => void;
  onRequestDelete: (item: ProductItem, index: number) => void;
}

export function ProductRow({
  index,
  item,
  hasDiscount,
  canDelete,
  onChange,
  onRequestDelete,
}: ProductRowProps) {
  const totals = calculateRowTotals(item, hasDiscount);

  return (
    <div className={styles.row}>
      <div className={styles.header}>
        <span className={styles.number}>Позиція #{index + 1}</span>
        <Button
          variant="iconDanger"
          disabled={!canDelete}
          aria-label={`Видалити позицію #${index + 1}`}
          title={
            canDelete
              ? "Видалити цю позицію"
              : "У накладній має бути щонайменше одна позиція"
          }
          onClick={() => onRequestDelete(item, index)}
        >
          <X size={16} strokeWidth={2} />
        </Button>
      </div>

      <div className={styles.fields}>
        <input
          name="productName"
          list="products"
          placeholder="Назва товару"
          value={item.productName}
          onChange={(e) => onChange(item.id, "productName", e.target.value)}
          required
        />
        <input
          name="qty"
          type="number"
          step="any"
          min="0.01"
          placeholder="Кількість"
          value={item.qty}
          onChange={(e) => onChange(item.id, "qty", e.target.value)}
          required
        />
        <input
          name="measurementUnit"
          placeholder="Одиниця вимірювання"
          value={item.measurementUnit}
          onChange={(e) => onChange(item.id, "measurementUnit", e.target.value)}
          required
        />
        <input
          name="price"
          type="number"
          step="0.01"
          min="0"
          placeholder="Ціна"
          value={item.price}
          onChange={(e) => onChange(item.id, "price", e.target.value)}
          required
        />
        <input
          name="discount"
          type="number"
          step="0.01"
          min="0"
          max="100"
          placeholder="Знижка (%)"
          className={clsx(!hasDiscount && styles.hiddenInput)}
          value={item.discount}
          onChange={(e) => onChange(item.id, "discount", e.target.value)}
          required={hasDiscount}
        />
      </div>

      {totals.hasValues && (
        <div className={styles.total}>
          {hasDiscount ? (
            <>
              <span>
                Без знижки: {formatMoney(totals.sumBeforeDiscount)} грн
              </span>
              <span className={styles.discount}>
                Знижка: -{formatMoney(totals.discountAmount)} грн
              </span>
              <strong>До сплати: {formatMoney(totals.sumFinal)} грн</strong>
            </>
          ) : (
            <strong>Сума: {formatMoney(totals.sumFinal)} грн</strong>
          )}
        </div>
      )}
    </div>
  );
}
