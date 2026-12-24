import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import type {
  DocxRowData,
  DocxTemplateData,
  GenerateDocxParams,
  GenerateDocxResult,
} from "../types/invoice";
import {
  loadProductsFromStorage,
  saveBlobToTarget,
  saveInvoiceNumber,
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

  const allProducts = [
    ...new Set([
      ...loadProductsFromStorage(),
      ...rows.map((r) => r.productName),
    ]),
  ];
  saveProductsToStorage(allProducts);
  saveInvoiceNumber(trimmedInvoiceNumber);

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
    return { ...status, products: allProducts };
  } catch (err) {
    console.error("Помилка при збереженні:", err);
    return {
      message: "❌ Помилка при збереженні файлу.",
      isError: true,
      products: allProducts,
    };
  }
}
