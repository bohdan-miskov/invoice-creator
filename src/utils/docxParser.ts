import PizZip from "pizzip";
import type {
  ParsedInvoicePreview,
  SerializableProductItem,
} from "../types/invoice";
import { calculateInvoiceTotals } from "./calculations";
import { getTodayDateString } from "./date";
import { loadAppSettings } from "./storage";

const UA_MONTHS: Record<string, string> = {
  січня: "01",
  січень: "01",
  лютого: "02",
  лютий: "02",
  березня: "03",
  березень: "03",
  квітня: "04",
  квітень: "04",
  травня: "05",
  травень: "05",
  червня: "06",
  червень: "06",
  липня: "07",
  липень: "07",
  серпня: "08",
  серпень: "08",
  вересня: "09",
  вересень: "09",
  жовтня: "10",
  жовтень: "10",
  листопада: "11",
  листопад: "11",
  грудня: "12",
  грудень: "12",
};

function normalizeText(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function getElementText(el: Element): string {
  const textNodes = el.getElementsByTagName("w:t");
  let result = "";
  for (let i = 0; i < textNodes.length; i += 1) {
    result += textNodes[i].textContent ?? "";
  }
  return normalizeText(result);
}

function getRowCellsText(row: Element): string[] {
  const cells: string[] = [];
  const children = row.children;
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (child.tagName === "w:tc") {
      cells.push(getElementText(child));
    }
  }
  return cells;
}

function parseUkrainianDate(rawDate: string): string {
  const cleaned = normalizeText(rawDate)
    .replace(/^від\s+/i, "")
    .replace(/\s*р\.?$/i, "")
    .trim();

  // ISO format YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return cleaned;
  }

  // DD.MM.YYYY
  const dotMatch = cleaned.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dotMatch) {
    const [, day, month, year] = dotMatch;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  // "24 грудня 2026"
  const wordMatch = cleaned.match(/^(\d{1,2})\s+([а-яіїєґА-ЯІЇЄҐ]+)\s+(\d{4})$/);
  if (wordMatch) {
    const [, day, monthWord, year] = wordMatch;
    const month = UA_MONTHS[monthWord.toLowerCase()];
    if (month) {
      return `${year}-${month}-${day.padStart(2, "0")}`;
    }
  }

  return getTodayDateString();
}

function parseNumberString(raw: string): string {
  const cleaned = normalizeText(raw).replace(/\s/g, "").replace(",", ".");
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? String(num) : "";
}

function extractBaseFileName(
  fileName: string,
  invoiceDate: string,
  invoiceNumber: string,
  fallbackName: string
): string {
  const withoutExt = fileName.replace(/\.docx$/i, "").trim();
  if (!withoutExt) return fallbackName;

  const exactSuffix = `_${invoiceDate}_${invoiceNumber}`;
  if (invoiceNumber && withoutExt.endsWith(exactSuffix)) {
    return withoutExt.slice(0, -exactSuffix.length) || fallbackName;
  }

  const genericMatch = withoutExt.match(/^(.*)_\d{4}-\d{2}-\d{2}_[^_]+$/);
  if (genericMatch && genericMatch[1].trim()) {
    return genericMatch[1].trim();
  }

  return withoutExt;
}

export function parseDocxXml(
  xmlText: string,
  sourceFileName: string
): ParsedInvoicePreview {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, "application/xml");

  const parserError = xmlDoc.getElementsByTagName("parsererror")[0];
  if (parserError) {
    throw new Error("Не вдалося прочитати XML-структуру документа.");
  }

  const rows = xmlDoc.getElementsByTagName("w:tr");
  if (rows.length === 0) {
    throw new Error("У документі не знайдено таблиці накладної.");
  }

  let supplier = "";
  let buyer = "";
  let invoiceNumber = "";
  let invoiceDate = getTodayDateString();
  let hasDiscount = false;
  let inItemsSection = false;
  const items: SerializableProductItem[] = [];

  for (let i = 0; i < rows.length; i += 1) {
    const cells = getRowCellsText(rows[i]);
    if (cells.length === 0) continue;

    const firstCell = cells[0];
    const rowJoined = cells.join(" ");

    // Header metadata rows
    if (!inItemsSection) {
      if (/^Постачальник:/i.test(firstCell) && cells.length >= 2) {
        supplier = cells[1] || supplier;
        continue;
      }

      if (/^Покупець:/i.test(firstCell) && cells.length >= 2) {
        buyer = cells[1] || buyer;
        continue;
      }

      if (/№/.test(firstCell) && /від/i.test(rowJoined)) {
        const numberMatch = firstCell.match(/№\s*(.+)/);
        if (numberMatch) {
          invoiceNumber = normalizeText(numberMatch[1]);
        }
        const dateCell = cells.find((c) => /від\s+/i.test(c));
        if (dateCell) {
          invoiceDate = parseUkrainianDate(dateCell);
        }
        continue;
      }

      // Items table header row
      if (firstCell === "№" && cells.some((c) => /^Товар$/i.test(c))) {
        inItemsSection = true;
        hasDiscount = cells.some(
          (c) => /знижк/i.test(c) || /Сума без знижки/i.test(c)
        );
        continue;
      }

      continue;
    }

    // Stop when reaching total/summary rows
    if (
      cells.some((c) => /^Разом:/i.test(c)) ||
      /^Всього\s+найменувань/i.test(firstCell)
    ) {
      break;
    }

    // Skip empty spacer rows
    if (!/^\d+$/.test(firstCell)) {
      continue;
    }

    // Standard row: [no, productName, qty, msU, price, sumAll]
    // Discount row: [no, productName, qty, msU, price, sumAll, disc, sumDisc]
    if (cells.length >= 6) {
      const isRowWithDiscount = hasDiscount || cells.length >= 8;
      if (cells.length >= 8) {
        hasDiscount = true;
      }

      const productName = cells[1];
      const qty = parseNumberString(cells[2]);
      const measurementUnit = cells[3];
      const price = parseNumberString(cells[4]);
      const sumAllNum = parseFloat(parseNumberString(cells[5]));

      let discount = "";
      if (isRowWithDiscount && cells.length >= 7) {
        const discNum = parseFloat(parseNumberString(cells[6]));
        if (Number.isFinite(discNum) && Number.isFinite(sumAllNum) && sumAllNum > 0) {
          discount = String(+((discNum / sumAllNum) * 100).toFixed(2));
        } else {
          discount = "0";
        }
      }

      if (productName || qty || price) {
        items.push({
          productName,
          qty,
          measurementUnit,
          price,
          discount,
        });
      }
    }
  }

  if (items.length === 0) {
    throw new Error(
      "Не вдалося розпізнати жодного товару. Переконайтеся, що файл створено цим генератором накладних."
    );
  }

  const settings = loadAppSettings();
  const baseFileName = extractBaseFileName(
    sourceFileName,
    invoiceDate,
    invoiceNumber,
    settings.defaultFileName
  );

  const totals = calculateInvoiceTotals(items, hasDiscount);

  return {
    sourceName: sourceFileName,
    itemCount: items.length,
    totalSum: totals.totalFinal.toFixed(2),
    data: {
      fileName: baseFileName,
      supplier: supplier || settings.defaultSupplier,
      buyer: buyer || settings.defaultBuyer,
      invoiceNumber,
      invoiceDate,
      hasDiscount,
      items,
    },
  };
}

export async function parseDocxInvoice(
  file: File
): Promise<ParsedInvoicePreview> {
  if (!file.name.toLowerCase().endsWith(".docx")) {
    throw new Error("Будь ласка, оберіть файл формату .docx.");
  }

  const arrayBuffer = await file.arrayBuffer();
  let zip: PizZip;
  try {
    zip = new PizZip(arrayBuffer);
  } catch {
    throw new Error("Файл пошкоджений або не є коректним документом .docx.");
  }

  const documentXml = zip.file("word/document.xml");
  if (!documentXml) {
    throw new Error("У файлі .docx відсутній вміст документа.");
  }

  return parseDocxXml(documentXml.asText(), file.name);
}
