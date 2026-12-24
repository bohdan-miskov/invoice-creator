import type {
  InvoiceTotals,
  ProductItem,
  RowTotals,
  SerializableProductItem,
} from "../types/invoice";

export function isItemEmpty(item: ProductItem | SerializableProductItem): boolean {
  return (
    item.productName.trim() === "" &&
    item.qty.trim() === "" &&
    item.measurementUnit.trim() === "" &&
    item.price.trim() === "" &&
    item.discount.trim() === ""
  );
}

export function clampDiscountPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function calculateRowTotals(
  item: ProductItem | SerializableProductItem,
  hasDiscount: boolean
): RowTotals {
  const qty = parseFloat(item.qty);
  const price = parseFloat(item.price);

  if (!Number.isFinite(qty) || !Number.isFinite(price) || qty < 0 || price < 0) {
    return {
      hasValues: false,
      sumBeforeDiscount: 0,
      discountAmount: 0,
      sumFinal: 0,
    };
  }

  const sumBeforeDiscount = +(qty * price).toFixed(2);
  let discountAmount = 0;

  if (hasDiscount) {
    const rawPercent = parseFloat(item.discount);
    if (Number.isFinite(rawPercent)) {
      const discountPercent = clampDiscountPercent(rawPercent);
      discountAmount = +((sumBeforeDiscount * discountPercent) / 100).toFixed(2);
    }
  }

  const sumFinal = +(sumBeforeDiscount - discountAmount).toFixed(2);

  return {
    hasValues: true,
    sumBeforeDiscount,
    discountAmount,
    sumFinal,
  };
}

export function calculateInvoiceTotals(
  items: Array<ProductItem | SerializableProductItem>,
  hasDiscount: boolean
): InvoiceTotals {
  let validRowsCount = 0;
  let totalBeforeDiscount = 0;
  let totalDiscount = 0;
  let totalFinal = 0;

  for (const item of items) {
    const row = calculateRowTotals(item, hasDiscount);
    if (row.hasValues) {
      validRowsCount += 1;
      totalBeforeDiscount += row.sumBeforeDiscount;
      totalDiscount += row.discountAmount;
      totalFinal += row.sumFinal;
    }
  }

  return {
    validRowsCount,
    totalBeforeDiscount: +totalBeforeDiscount.toFixed(2),
    totalDiscount: +totalDiscount.toFixed(2),
    totalFinal: +totalFinal.toFixed(2),
  };
}

export function formatMoney(amount: number): string {
  return amount.toLocaleString("uk-UA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}
