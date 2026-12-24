import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import type {
  DocxRowData,
  DocxTemplateData,
  GenerateDocxParams,
  GenerateDocxResult,
  InvoiceSnapshot,
} from "../types/invoice";
import {
  loadProductsFromStorage,
  saveBlobToTarget,
  saveInvoiceNumber,
  saveInvoiceToHistory,
  saveProductsToStorage,
} from "./storage";
import { sumToWordsUA } from "./sumToWordsUa";

export async function generateDocx({
  fileName,
  supplier,
  buyer,
  invoiceNumber,
  invoiceDate,
  hasDiscount,
  items,
  directoryHandle,
}: GenerateDocxParams): Promise<GenerateDocxResult> {
  const trimmedFileName = fileName.trim();
  const trimmedSupplier = supplier.trim();
  const trimmedBuyer = buyer.trim();
  const trimmedInvoiceNumber = invoiceNumber.trim();
  const parsedInvoiceDate = new Date(invoiceDate);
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
    const sum = +(qty * price).toFixed(2);
    const rowData: DocxRowData = {
      no: index + 1,
      productName,
      qty,
      msU: measurementUnit,
      price: price.toFixed(2),
      sumAll: sum.toFixed(2),
    };

    if (hasDiscount) {
      const discountPercent = parseFloat(item.discount);
      const discount = ((sum * discountPercent) / 100).toFixed(2);
      rowData.disc = discount;
      rowData.sumDisc = (sum - parseFloat(discount)).toFixed(2);
    }

    return rowData;
  });

  const total = rows
    .reduce((acc, r) => acc + parseFloat(r.sumAll), 0)
    .toFixed(2);

  // Keep existing order so oldest suggestions stay at the beginning for partial cleanup
  const existingProducts = loadProductsFromStorage();
  const existingSet = new Set(existingProducts);
  const allProducts = [...existingProducts];
  for (const row of rows) {
    if (row.productName && !existingSet.has(row.productName)) {
      existingSet.add(row.productName);
      allProducts.push(row.productName);
    }
  }

  const productsSaved = saveProductsToStorage(allProducts);
  const numberSaved = saveInvoiceNumber(trimmedInvoiceNumber);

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

  const historyResult = saveInvoiceToHistory(snapshot);
  const quotaExceeded = !productsSaved || !numberSaved || !historyResult.saved;

  const templateFile = hasDiscount
    ? "extendedSaleTemplate.docx"
    : "template.docx";
  const url = `${import.meta.env.BASE_URL}${templateFile}`;
  const templateContent = await fetch(url).then((res) => res.arrayBuffer());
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

  try {
    const status = await saveBlobToTarget(blob, finalFileName, directoryHandle);
    const quotaNote = quotaExceeded
      ? " (Увага: сховище браузера переповнене — очистіть старі підказки товарів.)"
      : "";
    return {
      message: `${status.message}${quotaNote}`,
      isError: quotaExceeded,
      products: productsSaved ? allProducts : existingProducts,
      history: historyResult.history,
      quotaExceeded,
    };
  } catch (err) {
    console.error("Помилка при збереженні:", err);
    return {
      message: "❌ Помилка при збереженні файлу.",
      isError: true,
      products: productsSaved ? allProducts : existingProducts,
      history: historyResult.history,
      quotaExceeded,
    };
  }
}
