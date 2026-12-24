import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useConfirmModal } from "../../src/hooks/useConfirmModal";

describe("useConfirmModal", () => {
  it("opens with config and closes preserving state for exit animation", () => {
    const onConfirm = vi.fn();
    const { result } = renderHook(() => useConfirmModal());

    expect(result.current.isModalOpen).toBe(false);
    expect(result.current.modalState).toBeNull();

    act(() => {
      result.current.openModal({
        variant: "danger",
        title: "Видалити?",
        description: "Точно?",
        confirmLabel: "Так",
        onConfirm,
      });
    });
    expect(result.current.isModalOpen).toBe(true);
    expect(result.current.modalState?.title).toBe("Видалити?");

    act(() => {
      result.current.closeModal();
    });
    expect(result.current.isModalOpen).toBe(false);
    expect(result.current.modalState?.title).toBe("Видалити?");
  });
});
