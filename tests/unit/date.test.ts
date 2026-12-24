import { afterEach, describe, expect, it, vi } from "vitest";
import { getTodayDateString, parseLocalDate } from "../../src/utils/date";

describe("getTodayDateString", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns local date in YYYY-MM-DD format with zero padding", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 5, 9, 30, 0));
    expect(getTodayDateString()).toBe("2026-01-05");
  });
});

describe("parseLocalDate", () => {
  it("parses ISO YYYY-MM-DD as local midnight without timezone drift", () => {
    const date = parseLocalDate("2026-12-24");
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(24);
  });

  it("falls back to Date parsing for non-ISO valid date strings", () => {
    const date = parseLocalDate("2026-03-15T12:00:00Z");
    expect(Number.isNaN(date.getTime())).toBe(false);
    expect(date.getUTCFullYear()).toBe(2026);
  });

  it("returns a valid current Date when input string is invalid", () => {
    const date = parseLocalDate("not-a-date");
    expect(Number.isNaN(date.getTime())).toBe(false);
  });
});
