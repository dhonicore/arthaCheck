import { describe, expect, it } from "vitest";
import { formatINRInWords, numberToIndianWords } from "./words";

describe("Indian amount words", () => {
  it("formats common loan amounts", () => {
    expect(numberToIndianWords(100_000)).toBe("One lakh");
    expect(numberToIndianWords(150_000)).toBe("One lakh fifty thousand");
    expect(numberToIndianWords(125_000)).toBe("One lakh twenty five thousand");
    expect(numberToIndianWords(5_000)).toBe("Five thousand");
    expect(numberToIndianWords(5_200)).toBe("Five thousand two hundred");
  });

  it("handles zero, crores and non-finite values", () => {
    expect(numberToIndianWords(0)).toBe("Zero");
    expect(numberToIndianWords(10_000_000)).toBe("One crore");
    expect(numberToIndianWords(Number.NaN)).toBe("");
  });

  it("adds the rupee unit and handles unknown values", () => {
    expect(formatINRInWords(5_000)).toBe("Five thousand rupees");
    expect(formatINRInWords(null)).toBe("");
  });
});
