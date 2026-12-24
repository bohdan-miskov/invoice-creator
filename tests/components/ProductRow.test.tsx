import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ProductRow } from "../../src/components/ProductRow/ProductRow";
import { createProductItem } from "../helpers/factories";

function renderRow(overrides: Partial<Parameters<typeof ProductRow>[0]> = {}) {
  const props: Parameters<typeof ProductRow>[0] = {
    index: 0,
    item: createProductItem({ discount: "15" }),
    hasDiscount: false,
    canDelete: true,
    isFirst: false,
    isLast: false,
    autoFocusName: false,
    onNameFocused: vi.fn(),
    onChange: vi.fn(),
    onDuplicate: vi.fn(),
    onMove: vi.fn(),
    onRequestDelete: vi.fn(),
    ...overrides,
  };
  return { ...render(<ProductRow {...props} />), props };
}

describe("ProductRow", () => {
  it("sets min='0.001' on qty input and disables discount input when hasDiscount is false", () => {
    renderRow({ hasDiscount: false });

    const qtyInput = screen.getByPlaceholderText("Кількість");
    expect(qtyInput).toHaveAttribute("min", "0.001");

    const discountInput = screen.getByPlaceholderText("Знижка (%)");
    expect(discountInput).toBeDisabled();
    expect(discountInput).not.toBeRequired();

    // Hidden discount must not be applied in row summary
    expect(screen.getByText(/Сума: 500,00 грн/)).toBeInTheDocument();
    expect(screen.queryByText(/Знижка:/)).not.toBeInTheDocument();
  });

  it("enables discount validation constraints and displays discount breakdown when hasDiscount is true", () => {
    renderRow({ hasDiscount: true });

    const discountInput = screen.getByPlaceholderText("Знижка (%)");
    expect(discountInput).toBeEnabled();
    expect(discountInput).toBeRequired();
    expect(discountInput).toHaveAttribute("min", "0");
    expect(discountInput).toHaveAttribute("max", "100");

    expect(screen.getByText(/Без знижки: 500,00 грн/)).toBeInTheDocument();
    expect(screen.getByText(/Знижка: -75,00 грн/)).toBeInTheDocument();
    expect(screen.getByText(/До сплати: 425,00 грн/)).toBeInTheDocument();
  });

  it("triggers move, duplicate, and delete callbacks and respects disabled states", async () => {
    const user = userEvent.setup();
    const { props } = renderRow({
      index: 1,
      canDelete: true,
      isFirst: false,
      isLast: true,
    });

    const moveUpBtn = screen.getByRole("button", {
      name: "Перемістити позицію #2 вгору",
    });
    const moveDownBtn = screen.getByRole("button", {
      name: "Перемістити позицію #2 вниз",
    });
    const dupBtn = screen.getByRole("button", {
      name: "Дублювати позицію #2",
    });
    const deleteBtn = screen.getByRole("button", {
      name: "Видалити позицію #2",
    });

    expect(moveDownBtn).toBeDisabled();
    await user.click(moveUpBtn);
    await user.click(dupBtn);
    await user.click(deleteBtn);

    expect(props.onMove).toHaveBeenCalledWith(props.item.id, "up");
    expect(props.onDuplicate).toHaveBeenCalledWith(props.item.id);
    expect(props.onRequestDelete).toHaveBeenCalledWith(props.item, 1);
  });

  it("autofocuses product name input when autoFocusName is true", () => {
    const onNameFocused = vi.fn();
    renderRow({ autoFocusName: true, onNameFocused });

    expect(screen.getByPlaceholderText("Назва товару")).toHaveFocus();
    expect(onNameFocused).toHaveBeenCalledOnce();
  });
});
