import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import PizZip from "pizzip";
import { describe, expect, it, vi } from "vitest";
import {
  buildInvoiceDocx,
  sanitizeFileName,
} from "../../src/utils/docxGenerator";
import { parseDocxInvoice, parseDocxXml } from "../../src/utils/docxParser";
import { createProductItem } from "../helpers/factories";

function mockTemplateFetch() {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    const templateName = url.includes("extendedSaleTemplate.docx")
      ? "extendedSaleTemplate.docx"
      : "template.docx";
    const bytes = readFileSync(resolve(process.cwd(), "public", templateName));
    return new Response(bytes, { status: 200 });
  });
}

function createDocxFile(blob: Blob, name: string): File {
  return new File([blob], name, {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

describe("sanitizeFileName", () => {
  it("replaces OS-forbidden and control characters with dashes", () => {
    expect(sanitizeFileName('Накладна/12:2026*?"<>|\\тест')).toBe(
      "Накладна-12-2026-тест"
    );
    expect(sanitizeFileName("file\u0000name\u001f")).toBe("file-name-");
  });

  it("trims trailing dots/spaces and falls back when result is empty", () => {
    expect(sanitizeFileName("Накладна...  ")).toBe("Накладна");
    expect(sanitizeFileName("   ")).toBe("invoice");
  });
});

describe("buildInvoiceDocx & parseDocxInvoice round-trip", () => {
  it("generates and parses a standard invoice (without discount)", async () => {
    mockTemplateFetch();

    const built = await buildInvoiceDocx({
      fileName: "Накладна",
      supplier: "Моно Електро",
      buyer: "ТОВ Ромашка",
      invoiceNumber: "105",
      invoiceDate: "2026-12-24",
      hasDiscount: false,
      items: [
        createProductItem({
          id: 1,
          productName: "Кабель ВВГ 3x2.5",
          qty: "10",
          measurementUnit: "м",
          price: "45.5",
          discount: "30", // must be ignored when hasDiscount=false
        }),
        createProductItem({
          id: 2,
          productName: "Дріт ПВС",
          qty: "0.005",
          measurementUnit: "км",
          price: "2000",
          discount: "",
        }),
      ],
    });

    expect(built.finalFileName).toBe("Накладна_2026-12-24_105.docx");

    const parsed = await parseDocxInvoice(
      createDocxFile(built.blob, built.finalFileName)
    );
    expect(parsed.data.fileName).toBe("Накладна");
    expect(parsed.data.supplier).toBe("Моно Електро");
    expect(parsed.data.buyer).toBe("ТОВ Ромашка");
    expect(parsed.data.invoiceNumber).toBe("105");
    expect(parsed.data.invoiceDate).toBe("2026-12-24");
    expect(parsed.data.hasDiscount).toBe(false);
    expect(parsed.itemCount).toBe(2);
    expect(parsed.totalSum).toBe("465.00");
    expect(parsed.data.items[0].discount).toBe("");

    // Confirm discount fields are absent from the generated DOCX XML
    const zip = new PizZip(await built.blob.arrayBuffer());
    const xml = zip.file("word/document.xml")!.asText();
    expect(xml).not.toContain("Знижка");
    expect(xml).toContain("465.00");
  });

  it("generates and parses an invoice with discount using extendedSaleTemplate", async () => {
    mockTemplateFetch();

    const built = await buildInvoiceDocx({
      fileName: "Накладна",
      supplier: "Моно Електро",
      buyer: "Іван Петренко",
      invoiceNumber: "12/2026",
      invoiceDate: "2026-01-05",
      hasDiscount: true,
      items: [
        createProductItem({
          id: 1,
          productName: "Лампа LED",
          qty: "4",
          measurementUnit: "шт",
          price: "100",
          discount: "15",
        }),
      ],
    });

    expect(built.finalFileName).toBe("Накладна_2026-01-05_12-2026.docx");

    const parsed = await parseDocxInvoice(
      createDocxFile(built.blob, built.finalFileName)
    );
    expect(parsed.data.fileName).toBe("Накладна");
    expect(parsed.data.invoiceNumber).toBe("12/2026");
    expect(parsed.data.invoiceDate).toBe("2026-01-05");
    expect(parsed.data.hasDiscount).toBe(true);
    expect(parsed.totalSum).toBe("340.00");
    expect(parsed.data.items[0].discount).toBe("15");
  });

  it("does not throw or clamp when out-of-range discount is passed directly", async () => {
    mockTemplateFetch();

    const built = await buildInvoiceDocx({
      fileName: "Накладна",
      supplier: "Моно Електро",
      buyer: "Покупець",
      invoiceNumber: "200",
      invoiceDate: "2026-12-24",
      hasDiscount: true,
      items: [createProductItem({ qty: "1", price: "100", discount: "120" })],
    });

    const zip = new PizZip(await built.blob.arrayBuffer());
    const xml = zip.file("word/document.xml")!.asText();
    expect(xml).toContain("120.00");
    expect(xml).toContain("-20.00");
  });

  it("throws descriptive errors for invalid qty, negative price, and failed template fetch", async () => {
    mockTemplateFetch();

    await expect(
      buildInvoiceDocx({
        fileName: "Накладна",
        supplier: "A",
        buyer: "B",
        invoiceNumber: "1",
        invoiceDate: "2026-12-24",
        hasDiscount: false,
        items: [createProductItem({ qty: "0" })],
      })
    ).rejects.toThrow("кількість має бути більшою за 0");

    await expect(
      buildInvoiceDocx({
        fileName: "Накладна",
        supplier: "A",
        buyer: "B",
        invoiceNumber: "1",
        invoiceDate: "2026-12-24",
        hasDiscount: false,
        items: [createProductItem({ price: "-10" })],
      })
    ).rejects.toThrow("ціна не може бути від'ємною");

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(null, { status: 404 })
    );
    await expect(
      buildInvoiceDocx({
        fileName: "Накладна",
        supplier: "A",
        buyer: "B",
        invoiceNumber: "1",
        invoiceDate: "2026-12-24",
        hasDiscount: false,
        items: [createProductItem()],
      })
    ).rejects.toThrow("HTTP 404");
  });
});

describe("parseDocxInvoice & parseDocxXml error and edge cases", () => {
  it("rejects non-docx files, corrupt zips, and zips missing document.xml", async () => {
    await expect(
      parseDocxInvoice(new File(["hi"], "invoice.pdf"))
    ).rejects.toThrow(".docx");

    await expect(
      parseDocxInvoice(new File(["not a zip"], "invoice.docx"))
    ).rejects.toThrow("пошкоджений");

    const zip = new PizZip();
    zip.file("other.txt", "hello");
    const emptyZipFile = createDocxFile(
      new Blob([zip.generate({ type: "arraybuffer" })]),
      "empty.docx"
    );
    await expect(parseDocxInvoice(emptyZipFile)).rejects.toThrow(
      "відсутній вміст"
    );
  });

  it("throws on malformed XML, missing table, or empty items", () => {
    expect(() => parseDocxXml("<broken", "a.docx")).toThrow("XML");
    expect(() =>
      parseDocxXml(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>',
        "a.docx"
      )
    ).toThrow("таблиці");
    expect(() =>
      parseDocxXml(
        `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:tbl><w:tr><w:tc><w:t>№</w:t></w:tc><w:tc><w:t>Товар</w:t></w:tc></w:tr></w:tbl>
        </w:document>`,
        "a.docx"
      )
    ).toThrow("жодного товару");
  });

  it("parses DD.MM.YYYY dates and Ukrainian comma-decimal numbers", () => {
    const xml = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:tbl>
        <w:tr><w:tc><w:t>№ А-7</w:t></w:tc><w:tc><w:t>від 07.03.2026</w:t></w:tc></w:tr>
        <w:tr><w:tc><w:t>№</w:t></w:tc><w:tc><w:t>Товар</w:t></w:tc></w:tr>
        <w:tr>
          <w:tc><w:t>1</w:t></w:tc>
          <w:tc><w:t>Шнур</w:t></w:tc>
          <w:tc><w:t>2,5</w:t></w:tc>
          <w:tc><w:t>м</w:t></w:tc>
          <w:tc><w:t>1 200,40</w:t></w:tc>
          <w:tc><w:t>3 001,00</w:t></w:tc>
        </w:tr>
        <w:tr><w:tc><w:t>Разом:</w:t></w:tc></w:tr>
      </w:tbl>
    </w:document>`;

    const parsed = parseDocxXml(xml, "Рахунок_2026-03-07_А-7.docx");
    expect(parsed.data.fileName).toBe("Рахунок");
    expect(parsed.data.invoiceNumber).toBe("А-7");
    expect(parsed.data.invoiceDate).toBe("2026-03-07");
    expect(parsed.data.items[0]).toEqual({
      productName: "Шнур",
      qty: "2.5",
      measurementUnit: "м",
      price: "1200.4",
      discount: "",
    });
    expect(parsed.totalSum).toBe("3001.00");
  });
});
