import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmModal } from "../../src/components/ConfirmModal/ConfirmModal";

describe("ConfirmModal", () => {
  it("shows danger badge for danger variant and invokes callbacks", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmModal
        isOpen
        variant="danger"
        title="Видалити товар?"
        description={<p>Опис дії</p>}
        confirmLabel="Видалити"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.getByText("Критична дія")).toBeInTheDocument();
    expect(screen.getByText("Опис дії")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Видалити" }));
    expect(onConfirm).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Скасувати" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
