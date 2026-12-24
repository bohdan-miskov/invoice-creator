import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InvoiceSummary } from "../../src/components/InvoiceSummary/InvoiceSummary";

describe("InvoiceSummary", () => {
  it("hides discount lines and words when no valid rows exist", () => {
    render(
      <InvoiceSummary
        totals={{
          validRowsCount: 0,
          totalBeforeDiscount: 0,
          totalDiscount: 0,
          totalFinal: 0,
        }}
        hasDiscount={false}
      />
    );

    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.queryByText(/Сума без знижки/)).not.toBeInTheDocument();
    expect(screen.queryByText(/грив/)).not.toBeInTheDocument();
  });

  it("shows discount lines and Ukrainian total in words when hasDiscount is true", () => {
    render(
      <InvoiceSummary
        totals={{
          validRowsCount: 2,
          totalBeforeDiscount: 200,
          totalDiscount: 50,
          totalFinal: 150,
        }}
        hasDiscount
      />
    );

    expect(screen.getByText("Сума без знижки:")).toBeInTheDocument();
    expect(screen.getByText("-50,00 грн")).toBeInTheDocument();
    expect(screen.getByText("150,00 грн")).toBeInTheDocument();
    expect(screen.getByText("Сто п’ятдесят гривень нуль копійок")).toBeInTheDocument();
  });
});
