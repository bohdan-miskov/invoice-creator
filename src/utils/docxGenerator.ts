import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import type {
  BuildInvoiceDocxParams,
  BuiltInvoiceDocx,
  DocxRowData,
  DocxTemplateData,
  InvoiceSnapshot,
} from "../types/invoice";
import { calculateRowTotals } from "./calculations";
import { parseLocalDate } from "./date";
import { sumToWordsUA } from "./sumToWordsUa";

export async function buildInvoiceDocx({
  fileName,
  supplier,
  buyer,
  invoiceNumber,
  invoiceDate,
  hasDiscount,
  items,
}: BuildInvoiceDocxParams): Promise<BuiltInvoiceDocx> {
  const trimmedFileName = fileName.trim();
  const trimmedSupplier = supplier.trim();
  const trimmedBuyer = buyer.trim();
  const trimmedInvoiceNumber = invoiceNumber.trim();
  const parsedInvoiceDate = parseLocalDate(invoiceDate);
  const invoiceFormattedDate = parsedInvoiceDate.toLocaleDateString("uk-UA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const rows: DocxRowData[] = items.map((item, index) => {
    const productName = item.productName.trim();
    const qty = parseFloat(item.qty);
    const price = parseFloat(item.price);
    const measurementUnit = item.measurementUnit.trim();

    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error(`Позиція #${index + 1}: кількість має бути більшою за 0.`);
    }
    if (!Number.isFinite(price) || price < 0) {
      throw new Error(`Позиція #${index + 1}: ціна не може бути від'ємною.`);
    }

    if (hasDiscount) {
      const rawDiscountPercent = parseFloat(item.discount);
      if (
        !Number.isFinite(rawDiscountPercent) ||
        rawDiscountPercent < 0 ||
        rawDiscountPercent > 100
      ) {
        throw new Error(
          `Позиція #${index + 1}: знижка має бути в межах від 0% до 100%.`
        );
      }
    }

    // Reuse shared calculation logic so DOCX matches UI preview exactly
    const rowTotals = calculateRowTotals(item, hasDiscount);

    const rowData: DocxRowData = {
      no: index + 1,
      productName,
      qty,
      msU: measurementUnit,
      price: price.toFixed(2),
      sumAll: rowTotals.sumBeforeDiscount.toFixed(2),
    };

    if (hasDiscount) {
      rowData.disc = rowTotals.discountAmount.toFixed(2);
      rowData.sumDisc = rowTotals.sumFinal.toFixed(2);
    }

    return rowData;
  });

  const total = rows
    .reduce((acc, r) => acc + parseFloat(r.sumAll), 0)
    .toFixed(2);

  const templateFile = hasDiscount
    ? "extendedSaleTemplate.docx"
    : "template.docx";
  const url = `${import.meta.env.BASE_URL}${templateFile}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Не вдалося завантажити шаблон ${templateFile} (HTTP ${response.status}).`
    );
  }

  const templateContent = await response.arrayBuffer();
  const zip = new PizZip(templateContent);
  const doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true });

  const docObject: DocxTemplateData = {
    supplier: trimmedSupplier,
    buyer: trimmedBuyer,
    invoiceNumber: trimmedInvoiceNumber,
    invoiceDate: invoiceFormattedDate,
    items: rows,
    length: rows.length,
    total,
    totalWithWords: sumToWordsUA(total),
  };

  if (hasDiscount) {
    const totalDiscount = rows
      .reduce((acc, r) => acc + parseFloat(r.disc ?? "0"), 0)
      .toFixed(2);
    docObject.tDisc = totalDiscount;

    const totalSum = rows
      .reduce((acc, r) => acc + parseFloat(r.sumDisc ?? "0"), 0)
      .toFixed(2);
    docObject.totalS = totalSum;

    docObject.totalWithWords = sumToWordsUA(totalSum);
  }

  doc.render(docObject);

  const blob = doc.getZip().generate({
    type: "blob",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });

  const finalFileName = `${trimmedFileName}_${invoiceDate}_${trimmedInvoiceNumber}.docx`;

  const snapshot: InvoiceSnapshot = {
    fileName: trimmedFileName,
    supplier: trimmedSupplier,
    buyer: trimmedBuyer,
    invoiceNumber: trimmedInvoiceNumber,
    invoiceDate,
    hasDiscount,
    items: items.map((item) => ({
      productName: item.productName.trim(),
      qty: item.qty.trim(),
      measurementUnit: item.measurementUnit.trim(),
      price: item.price.trim(),
      discount: item.discount.trim(),
    })),
  };

  return {
    blob,
    finalFileName,
    snapshot,
  };
}
