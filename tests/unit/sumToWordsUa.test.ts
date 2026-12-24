import { describe, expect, it } from "vitest";
import { sumToWordsUA } from "../../src/utils/sumToWordsUa";

describe("sumToWordsUA", () => {
  it("handles zero amount with 'нуль копійок'", () => {
    expect(sumToWordsUA(0)).toBe("Нуль гривень нуль копійок");
    expect(sumToWordsUA("0.00")).toBe("Нуль гривень нуль копійок");
  });

  it("uses correct feminine gender and plural forms for hryvnias and kopiyky", () => {
    expect(sumToWordsUA(1.01)).toBe("Одна гривня одна копійка");
    expect(sumToWordsUA(2.02)).toBe("Дві гривні дві копійки");
    expect(sumToWordsUA(5.05)).toBe("П’ять гривень п’ять копійок");
    expect(sumToWordsUA(11.11)).toBe("Одинадцять гривень одинадцять копійок");
    expect(sumToWordsUA(21.24)).toBe(
      "Двадцять одна гривня двадцять чотири копійки"
    );
    expect(sumToWordsUA(100)).toBe("Сто гривень нуль копійок");
  });

  it("handles thousands (feminine), millions (masculine), and billions (masculine)", () => {
    expect(sumToWordsUA(1000)).toBe("Одна тисяча гривень нуль копійок");
    expect(sumToWordsUA(2000)).toBe("Дві тисячі гривень нуль копійок");
    expect(sumToWordsUA(14000)).toBe("Чотирнадцять тисяч гривень нуль копійок");
    expect(sumToWordsUA(1_000_000)).toBe("Один мільйон гривень нуль копійок");
    expect(sumToWordsUA(2_000_000)).toBe("Два мільйони гривень нуль копійок");
    expect(sumToWordsUA(5_000_000)).toBe("П’ять мільйонів гривень нуль копійок");
    expect(sumToWordsUA(1_000_000_000)).toBe(
      "Один мільярд гривень нуль копійок"
    );
  });

  it("formats negative amounts with 'Мінус' prefix", () => {
    expect(sumToWordsUA(-1.5)).toBe("Мінус одна гривня п’ятдесят копійок");
  });

  it("returns empty string for invalid non-finite inputs", () => {
    expect(sumToWordsUA("abc")).toBe("");
    expect(sumToWordsUA(Number.NaN)).toBe("");
    expect(sumToWordsUA(Number.POSITIVE_INFINITY)).toBe("");
  });
});
