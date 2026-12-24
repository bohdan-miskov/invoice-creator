import type { ProductItem, ProductItemField } from "../types/invoice";

interface ProductRowProps {
  item: ProductItem;
  hasDiscount: boolean;
  onChange: (id: number, field: ProductItemField, value: string) => void;
}

export function ProductRow({ item, hasDiscount, onChange }: ProductRowProps) {
  return (
    <div className="item-row">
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
        step="1"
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
        placeholder="Ціна"
        value={item.price}
        onChange={(e) => onChange(item.id, "price", e.target.value)}
        required
      />
      <input
        name="discount"
        type="number"
        step="0.01"
        placeholder="Знижка (%)"
        className={hasDiscount ? "" : "hidden"}
        value={item.discount}
        onChange={(e) => onChange(item.id, "discount", e.target.value)}
        required={hasDiscount}
      />
    </div>
  );
}
