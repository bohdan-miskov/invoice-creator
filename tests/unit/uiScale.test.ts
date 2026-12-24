import { describe, expect, it } from "vitest";
import {
  applyUiScale,
  MAX_UI_SCALE,
  MIN_UI_SCALE,
  UI_SCALE_PRESETS,
} from "../../src/utils/uiScale";

describe("applyUiScale", () => {
  it("clears zoom when scale is 100%", () => {
    document.documentElement.style.zoom = "1.25";
    applyUiScale(100);
    expect(document.documentElement.style.zoom).toBe("");
  });

  it("applies fractional zoom for valid non-100 scales", () => {
    applyUiScale(125);
    expect(document.documentElement.style.zoom).toBe("1.25");
  });

  it("clamps scale to [MIN_UI_SCALE, MAX_UI_SCALE] and rounds decimals", () => {
    applyUiScale(10);
    expect(document.documentElement.style.zoom).toBe(String(MIN_UI_SCALE / 100));

    applyUiScale(300);
    expect(document.documentElement.style.zoom).toBe(String(MAX_UI_SCALE / 100));

    applyUiScale(114.6);
    expect(document.documentElement.style.zoom).toBe("1.15");
  });

  it("exposes presets inside the allowed range", () => {
    for (const preset of UI_SCALE_PRESETS) {
      expect(preset).toBeGreaterThanOrEqual(MIN_UI_SCALE);
      expect(preset).toBeLessThanOrEqual(MAX_UI_SCALE);
    }
  });
});
