import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "../../src/components/ErrorBoundary/ErrorBoundary";

function Boom(): never {
  throw new Error("Test crash");
}

describe("ErrorBoundary", () => {
  it("catches render error and displays fallback UI with technical details", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Сталася несподівана помилка")).toBeInTheDocument();
    expect(screen.getByText("Test crash")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Перезавантажити сторінку" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Скинути чернетку і перезавантажити" })
    ).toBeInTheDocument();
  });
});
