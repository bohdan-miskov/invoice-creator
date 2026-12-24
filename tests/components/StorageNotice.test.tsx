import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StorageNotice } from "../../src/components/StorageNotice/StorageNotice";
import type { StorageUsageInfo } from "../../src/types/invoice";

function makeUsage(overrides: Partial<StorageUsageInfo> = {}): StorageUsageInfo {
  return {
    usedBytes: 1024,
    estimatedQuotaBytes: 5 * 1024 * 1024,
    usagePercent: 10,
    productsCount: 5,
    historyCount: 2,
    isNearLimit: false,
    isCritical: false,
    ...overrides,
  };
}

describe("StorageNotice", () => {
  it("renders nothing when usage is healthy and forceShow is false", () => {
    const { container } = render(
      <StorageNotice usage={makeUsage()} onClearOldSuggestions={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("renders warning when near limit", () => {
    render(
      <StorageNotice
        usage={makeUsage({ isNearLimit: true, usagePercent: 85 })}
        onClearOldSuggestions={vi.fn()}
      />
    );
    expect(
      screen.getByText("Локальне сховище браузера заповнюється")
    ).toBeInTheDocument();
  });

  it("renders critical alert when forceShow is true and triggers cleanup callback", async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    render(
      <StorageNotice
        usage={makeUsage({ productsCount: 10 })}
        forceShow
        onClearOldSuggestions={onClear}
      />
    );

    expect(
      screen.getByText("Локальне сховище браузера майже заповнене")
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Очистити половину підказок" })
    );
    expect(onClear).toHaveBeenCalledOnce();
  });
});
