import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Modal } from "../../src/components/Modal/Modal";

describe("Modal", () => {
  it("renders dialog when open, locks scroll, and closes on Escape", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} labelledBy="modal-title">
        <h2 id="modal-title">Заголовок</h2>
      </Modal>
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(document.documentElement.style.overflow).toBe("hidden");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does not close on Escape when closeOnEsc is false", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} closeOnEsc={false}>
        <p>Контент</p>
      </Modal>
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes on backdrop mouseDown when closeOnBackdropClick is true", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose}>
        <p>Контент</p>
      </Modal>
    );

    const dialog = screen.getByRole("dialog");
    fireEvent.mouseDown(dialog);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(dialog.parentElement!);
    expect(onClose).toHaveBeenCalledOnce();
  });
});
