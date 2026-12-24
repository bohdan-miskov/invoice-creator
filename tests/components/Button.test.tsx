import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../../src/components/Button/Button";

describe("Button", () => {
  it("renders with default type='button' and handles clicks", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Зберегти</Button>);

    const btn = screen.getByRole("button", { name: "Зберегти" });
    expect(btn).toHaveAttribute("type", "button");
    await user.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("disables and marks aria-busy when isLoading is true", () => {
    render(<Button isLoading>Створення</Button>);
    const btn = screen.getByRole("button", { name: "Створення" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
  });
});
