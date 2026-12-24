import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SettingsModal } from "../../src/components/SettingsModal/SettingsModal";
import { DEFAULT_APP_SETTINGS } from "../../src/utils/storage";

describe("SettingsModal", () => {
  it("previews UI scale live and reverts on cancel", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSave = vi.fn();

    render(
      <SettingsModal
        isOpen
        settings={{ ...DEFAULT_APP_SETTINGS, uiScale: 100 }}
        onSave={onSave}
        onClose={onClose}
      />
    );

    await user.click(screen.getByRole("button", { name: "125%" }));
    expect(document.documentElement.style.zoom).toBe("1.25");

    await user.click(screen.getByRole("button", { name: "Скасувати" }));
    expect(document.documentElement.style.zoom).toBe("");
    expect(onClose).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("resets defaults and saves trimmed values", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(
      <SettingsModal
        isOpen
        settings={{
          invoiceNumberStep: 5,
          defaultFileName: "Старе",
          defaultSupplier: "Старий П",
          defaultBuyer: "Старий Б",
          uiScale: 140,
        }}
        onSave={onSave}
        onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "Стандартні значення" }));
    await user.click(screen.getByRole("button", { name: "Зберегти" }));

    expect(onSave).toHaveBeenCalledWith(DEFAULT_APP_SETTINGS);
  });
});
