import { describe, expect, it } from "vitest";
import {
  calculateInvoiceTotals,
  calculateRowTotals,
  formatBytes,
  formatMoney,
  isItemEmpty,
} from "../../src/utils/calculations";
import { createProductItem } from "../helpers/factories";

describe("isItemEmpty", () => {
  it("returns true when all fields are empty or whitespace", () => {
    const item = createProductItem({
      productName: "   ",
      qty: "",
      measurementUnit: "\t",
      price: " ",
      discount: "",
    });
    expect(isItemEmpty(item)).toBe(true);
  });

  it("returns false when any field has non-whitespace content", () => {
    expect(isItemEmpty(createProductItem({ productName: "Лампа" }))).toBe(false);
    expect(
      isItemEmpty(
        createProductItem({
          productName: "",
          qty: "",
          measurementUnit: "",
          price: "",
          discount: "5",
        })
      )
    ).toBe(false);
  });
});

describe("calculateRowTotals", () => {
  it("calculates row totals without discount", () => {
    const item = createProductItem({ qty: "2.5", price: "100.1", discount: "" });
    expect(calculateRowTotals(item, false)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 250.25,
      discountAmount: 0,
      sumFinal: 250.25,
    });
  });

  it("ignores non-empty discount when hasDiscount is false", () => {
    const item = createProductItem({ qty: "2", price: "100", discount: "25" });
    expect(calculateRowTotals(item, false)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 200,
      discountAmount: 0,
      sumFinal: 200,
    });
  });

  it("calculates row totals with discount", () => {
    const item = createProductItem({ qty: "3", price: "100", discount: "15" });
    expect(calculateRowTotals(item, true)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 300,
      discountAmount: 45,
      sumFinal: 255,
    });
  });

  it("allows fractional quantity greater than zero (e.g. 0.005)", () => {
    const item = createProductItem({ qty: "0.005", price: "2000", discount: "" });
    expect(calculateRowTotals(item, false)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 10,
      discountAmount: 0,
      sumFinal: 10,
    });
  });

  it("allows zero price (free item / gift)", () => {
    const item = createProductItem({ qty: "2", price: "0", discount: "10" });
    expect(calculateRowTotals(item, true)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 0,
      discountAmount: 0,
      sumFinal: 0,
    });
  });

  it("treats qty = 0, negative qty, negative price, or non-numeric values as invalid", () => {
    const invalidItems = [
      createProductItem({ qty: "0", price: "10" }),
      createProductItem({ qty: "-1", price: "10" }),
      createProductItem({ qty: "1", price: "-5" }),
      createProductItem({ qty: "", price: "10" }),
      createProductItem({ qty: "abc", price: "10" }),
      createProductItem({ qty: "1", price: "" }),
    ];

    for (const item of invalidItems) {
      expect(calculateRowTotals(item, false)).toEqual({
        hasValues: false,
        sumBeforeDiscount: 0,
        discountAmount: 0,
        sumFinal: 0,
      });
    }
  });

  it("does not clamp discount percent above 100 or below 0", () => {
    const overItem = createProductItem({ qty: "1", price: "100", discount: "120" });
    expect(calculateRowTotals(overItem, true)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 100,
      discountAmount: 120,
      sumFinal: -20,
    });

    const negativeItem = createProductItem({
      qty: "1",
      price: "100",
      discount: "-10",
    });
    expect(calculateRowTotals(negativeItem, true)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 100,
      discountAmount: -10,
      sumFinal: 110,
    });
  });

  it("treats empty discount as 0 when hasDiscount is true", () => {
    const item = createProductItem({ qty: "2", price: "50", discount: "" });
    expect(calculateRowTotals(item, true)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 100,
      discountAmount: 0,
      sumFinal: 100,
    });
  });

  it("rounds row amounts to 2 decimal places consistently", () => {
    const item = createProductItem({ qty: "3", price: "33.33", discount: "10" });
    expect(calculateRowTotals(item, true)).toEqual({
      hasValues: true,
      sumBeforeDiscount: 99.99,
      discountAmount: 10,
      sumFinal: 89.99,
    });
  });
});

describe("calculateInvoiceTotals", () => {
  it("aggregates only valid rows and rounds totals", () => {
    const items = [
      createProductItem({ id: 1, qty: "2", price: "10.10", discount: "10" }),
      createProductItem({ id: 2, qty: "0", price: "999", discount: "50" }), // invalid
      createProductItem({ id: 3, qty: "1", price: "5.05", discount: "0" }),
      createProductItem({ id: 4, qty: "", price: "", discount: "" }), // empty
    ];

    expect(calculateInvoiceTotals(items, true)).toEqual({
      validRowsCount: 2,
      totalBeforeDiscount: 25.25,
      totalDiscount: 2.02,
      totalFinal: 23.23,
    });
  });

  it("returns zeros when no rows are valid", () => {
    expect(calculateInvoiceTotals([], false)).toEqual({
      validRowsCount: 0,
      totalBeforeDiscount: 0,
      totalDiscount: 0,
      totalFinal: 0,
    });
  });
});

describe("formatMoney", () => {
  it("formats numbers in uk-UA locale with exactly 2 fraction digits", () => {
    const formatted = formatMoney(1234.5).replace(/\u00a0/g, " ");
    expect(formatted).toBe("1 234,50");
  });
});

describe("formatBytes", () => {
  it("formats bytes, kilobytes, and megabytes in Ukrainian units", () => {
    expect(formatBytes(512)).toBe("512 Б");
    expect(formatBytes(1024)).toBe("1.0 КБ");
    expect(formatBytes(1536)).toBe("1.5 КБ");
    expect(formatBytes(1024 * 1024)).toBe("1.00 МБ");
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2.50 МБ");
  });
});
