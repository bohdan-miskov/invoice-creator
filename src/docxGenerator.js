import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import {
  loadProductsFromStorage,
  saveInvoiceNumber,
  saveProductsToStorage,
  saveToDirectory,
  updateProductDatalist,
} from "./storage";
import { sumToWordsUA } from "./sumToWordsUa";
import templateUrl from "/template.docx?url";
import extendDiscTemplateUrl from "/extendedSaleTemplate.docx?url";

export async function generateDocx(form) {
  const fileName = form.fileName.value.trim();
  const supplier = form.supplier.value.trim();
  const buyer = form.buyer.value.trim();
  const invoiceNumber = form.invoiceNumber.value.trim();
  const invoiceDate = new Date(form.invoiceDate.value);
  const invoiceDateShortString = form.invoiceDate.value;
  const invoiceFormattedDate = invoiceDate.toLocaleDateString("uk-UA", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const hasDiscount = form.hasDiscount.checked;
  console.dir(form.hasDiscount);
  console.dir(form);

  const rows = Array.from(document.querySelectorAll("#items .item-row")).map(
    (row, index) => {
      const productName = row
        .querySelector('input[name="productName"]')
        .value.trim();
      const qty = parseFloat(row.querySelector('input[name="qty"]').value);
      const price = parseFloat(row.querySelector('input[name="price"]').value);
      const measurementUnit = row
        .querySelector('input[name="measurementUnit"]')
        .value.trim();
      const sum = +(qty * price).toFixed(2);
      const rowData = {
        no: index + 1,
        productName,
        qty,
        msU: measurementUnit,
        price: price.toFixed(2),
        sumAll: sum.toFixed(2),
      };

      if (hasDiscount) {
        const discountPercent = parseFloat(
          row.querySelector('input[name="discount"]').value
        );
        const discount = ((sum * discountPercent) / 100).toFixed(2);
        rowData.disc = discount;
        rowData.sumDisc = (sum - discount).toFixed(2);
      }

      return rowData;
    }
  );

  const total = rows
    .reduce((acc, r) => acc + parseFloat(r.sumAll), 0)
    .toFixed(2);

  const allProducts = new Set([
    ...loadProductsFromStorage(),
    ...rows.map((r) => r.productName),
  ]);
  saveProductsToStorage([...allProducts]);
  updateProductDatalist();
  saveInvoiceNumber(invoiceNumber);
  const url = hasDiscount ? extendDiscTemplateUrl : templateUrl;
  console.log("🚀 ~ generateDocx ~ url:", url);
  const templateContent = await fetch(url).then((res) => res.arrayBuffer());
  console.log("🚀 ~ generateDocx ~ templateContent:", templateContent);
  const zip = new PizZip(templateContent);
  const doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true });

  const docObject = {
    supplier,
    buyer,
    invoiceNumber,
    invoiceDate: invoiceFormattedDate,
    items: rows,
    length: rows.length,
    total,
    totalWithWords: sumToWordsUA(total),
  };

  if (hasDiscount) {
    const totalDiscount = rows
      .reduce((acc, r) => acc + parseFloat(r.disc), 0)
      .toFixed(2);
    docObject.tDisc = totalDiscount;

    const totalSum = rows
      .reduce((acc, r) => acc + parseFloat(r.sumDisc), 0)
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

  const finalFileName = `${fileName}_${invoiceDateShortString}_${invoiceNumber}.docx`;
  await saveToDirectory(blob, finalFileName);
}
