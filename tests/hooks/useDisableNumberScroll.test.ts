import { fireEvent, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDisableNumberScroll } from "../../src/hooks/useDisableNumberScroll";

describe("useDisableNumberScroll", () => {
  it("blurs focused number input on wheel, leaves text input focused", () => {
    renderHook(() => useDisableNumberScroll());

    const numInput = document.createElement("input");
    numInput.type = "number";
    document.body.appendChild(numInput);
    numInput.focus();
    expect(document.activeElement).toBe(numInput);

    fireEvent.wheel(document);
    expect(document.activeElement).not.toBe(numInput);

    const textInput = document.createElement("input");
    textInput.type = "text";
    document.body.appendChild(textInput);
    textInput.focus();
    expect(document.activeElement).toBe(textInput);

    fireEvent.wheel(document);
    expect(document.activeElement).toBe(textInput);

    numInput.remove();
    textInput.remove();
  });
});
