import { useEffect, useRef } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Copy, X } from "lucide-react";
import type { ProductItem, ProductItemField } from "../../types/invoice";
import { calculateRowTotals, formatMoney } from "../../utils/calculations";
import { Button } from "../Button/Button";
import { Tooltip } from "../Tooltip/Tooltip";
import styles from "./ProductRow.module.css";

interface ProductRowProps {
  index: number;
  item: ProductItem;
  hasDiscount: boolean;
  canDelete: boolean;
  isFirst: boolean;
  isLast: boolean;
  autoFocusName: boolean;
  onNameFocused: () => void;
  onChange: (id: number, field: ProductItemField, value: string) => void;
  onDuplicate: (id: number) => void;
  onMove: (id: number, direction: "up" | "down") => void;
  onRequestDelete: (item: ProductItem, index: number) => void;
}

export function ProductRow({
  index,
  item,
  hasDiscount,
  canDelete,
  isFirst,
  isLast,
  autoFocusName,
  onNameFocused,
  onChange,
  onDuplicate,
  onMove,
  onRequestDelete,
}: ProductRowProps) {
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const totals = calculateRowTotals(item, hasDiscount);

  useEffect(() => {
    if (autoFocusName && nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
      onNameFocused();
    }
  }, [autoFocusName, onNameFocused]);

  return (
    <div className={styles.row}>
      <div className={styles.header}>
        <span className={styles.number}>Позиція #{index + 1}</span>
        <div className={styles.headerActions}>
          <Tooltip content="Перемістити вгору" disabled={isFirst}>
            <Button
              variant="iconClose"
              disabled={isFirst}
              aria-label={`Перемістити позицію #${index + 1} вгору`}
              onClick={() => onMove(item.id, "up")}
            >
              <ArrowUp size={15} strokeWidth={2} />
            </Button>
          </Tooltip>
          <Tooltip content="Перемістити вниз" disabled={isLast}>
            <Button
              variant="iconClose"
              disabled={isLast}
              aria-label={`Перемістити позицію #${index + 1} вниз`}
              onClick={() => onMove(item.id, "down")}
            >
              <ArrowDown size={15} strokeWidth={2} />
            </Button>
          </Tooltip>
          <Tooltip content="Дублювати позицію">
            <Button
              variant="iconClose"
              aria-label={`Дублювати позицію #${index + 1}`}
              onClick={() => onDuplicate(item.id)}
            >
              <Copy size={14} strokeWidth={2} />
            </Button>
          </Tooltip>
          <Tooltip
            content={
              canDelete
                ? "Видалити цю позицію"
                : "У накладній має бути щонайменше одна позиція"
            }
          >
            <Button
              variant="iconDanger"
              disabled={!canDelete}
              aria-label={`Видалити позицію #${index + 1}`}
              onClick={() => onRequestDelete(item, index)}
            >
              <X size={16} strokeWidth={2} />
            </Button>
          </Tooltip>
        </div>
      </div>

      <div className={styles.fields}>
        <input
          ref={nameInputRef}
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
          min="0.001"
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
          disabled={!hasDiscount}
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
