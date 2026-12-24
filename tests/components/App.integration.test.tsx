import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { saveAs } from "file-saver";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import {
  loadInvoiceHistory,
  saveInvoiceNumber,
  saveInvoiceToHistory,
} from "../../src/utils/storage";
import { createInvoiceSnapshot } from "../helpers/factories";

vi.mock("file-saver", () => ({
  saveAs: vi.fn(),
}));

describe("App integration flows", () => {
  beforeEach(() => {
    saveInvoiceNumber("100");
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      const name = url.includes("extendedSaleTemplate.docx")
        ? "extendedSaleTemplate.docx"
        : "template.docx";
      const bytes = readFileSync(resolve(process.cwd(), "public", name));
      return new Response(bytes, { status: 200 });
    });
  });

  it("creates a standard invoice, saves it locally, updates history, and resets form", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByPlaceholderText("Назва товару"), "Кабель 3x2.5");
    await user.type(screen.getByPlaceholderText("Кількість"), "0.005");
    await user.type(screen.getByPlaceholderText("Одиниця вимірювання"), "км");
    await user.type(screen.getByPlaceholderText("Ціна"), "2000");

    await user.click(screen.getByRole("button", { name: "Створити DOCX" }));

    await waitFor(() => {
      expect(saveAs).toHaveBeenCalledOnce();
    });
    const history = loadInvoiceHistory();
    expect(history).toHaveLength(1);
    expect(history[0].totalSum).toBe("10.00");
    expect(history[0].data.items[0].productName).toBe("Кабель 3x2.5");
    // Form resets after successful generation
    expect(screen.getByPlaceholderText("Назва товару")).toHaveValue("");
  });

  it("blocks submit when discount exceeds 100% via input validation", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByLabelText("Додати колонку знижки"));
    await user.type(screen.getByPlaceholderText("Назва товару"), "Лампа");
    await user.type(screen.getByPlaceholderText("Кількість"), "1");
    await user.type(screen.getByPlaceholderText("Одиниця вимірювання"), "шт");
    await user.type(screen.getByPlaceholderText("Ціна"), "100");
    await user.type(screen.getByPlaceholderText("Знижка (%)"), "150");

    await user.click(screen.getByRole("button", { name: "Створити DOCX" }));
    expect(saveAs).not.toHaveBeenCalled();
    expect(loadInvoiceHistory()).toHaveLength(0);
  });

  it("ignores hidden out-of-range discount when discount checkbox is unchecked", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByLabelText("Додати колонку знижки"));
    await user.type(screen.getByPlaceholderText("Назва товару"), "Лампа");
    await user.type(screen.getByPlaceholderText("Кількість"), "2");
    await user.type(screen.getByPlaceholderText("Одиниця вимірювання"), "шт");
    await user.type(screen.getByPlaceholderText("Ціна"), "100");
    await user.type(screen.getByPlaceholderText("Знижка (%)"), "150");

    // Uncheck discount — disabled hidden input must not block submit or alter total
    await user.click(screen.getByLabelText("Додати колонку знижки"));
    await user.click(screen.getByRole("button", { name: "Створити DOCX" }));

    await waitFor(() => {
      expect(saveAs).toHaveBeenCalledOnce();
    });
    expect(loadInvoiceHistory()[0].totalSum).toBe("200.00");
  });

  it("deletes empty row immediately but asks confirmation for filled row", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Додати товар" }));
    expect(screen.getAllByPlaceholderText("Назва товару")).toHaveLength(2);

    // Delete empty second row — no confirmation modal
    await user.click(
      screen.getByRole("button", { name: "Видалити позицію #2" })
    );
    expect(screen.getAllByPlaceholderText("Назва товару")).toHaveLength(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Add filled row and request deletion — modal appears
    await user.click(screen.getByRole("button", { name: "Додати товар" }));
    await user.type(screen.getAllByPlaceholderText("Назва товару")[1], "Скоба");
    await user.click(
      screen.getByRole("button", { name: "Видалити позицію #2" })
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Видалити товар" }));
    expect(screen.getAllByPlaceholderText("Назва товару")).toHaveLength(1);
  });

  it("loads invoice from history in edit mode and displays banner", async () => {
    const user = userEvent.setup();
    saveInvoiceToHistory(
      createInvoiceSnapshot({
        invoiceNumber: "55",
        invoiceDate: "2026-02-10",
        buyer: "ТОВ Історія",
      })
    );

    render(<App />);
    await user.click(screen.getByRole("button", { name: /Історія \(1\/20\)/ }));
    await user.click(screen.getByRole("button", { name: "Редагувати" }));
    await user.click(screen.getByRole("button", { name: "Так, редагувати" }));

    expect(screen.getByText(/Режим редагування: завантажено накладну № 55/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Покупець")).toHaveValue("ТОВ Історія");
    expect(screen.getByPlaceholderText("Номер")).toHaveValue("55");
  });

  it("keeps form intact and shows storage notice when localStorage quota is exceeded", async () => {
    const user = userEvent.setup();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    render(<App />);

    await user.type(screen.getByPlaceholderText("Назва товару"), "Важливий товар");
    await user.type(screen.getByPlaceholderText("Кількість"), "1");
    await user.type(screen.getByPlaceholderText("Одиниця вимірювання"), "шт");
    await user.type(screen.getByPlaceholderText("Ціна"), "50");

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });

    await user.click(screen.getByRole("button", { name: "Створити DOCX" }));

    await waitFor(() => {
      expect(saveAs).toHaveBeenCalledOnce();
    });
    expect(
      screen.getByText("Локальне сховище браузера майже заповнене")
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Назва товару")).toHaveValue(
      "Важливий товар"
    );
  });
});
