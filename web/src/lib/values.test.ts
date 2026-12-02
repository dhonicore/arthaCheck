import { describe, expect, it } from "vitest";
import {
  canCalculateLoan,
  caretAfterDigits,
  countDigits,
  displayField,
  enteredField,
  needsConfirmation,
  numericErrorMessage,
  parseNumericInput,
  parseRateInput,
  unknownField,
  type FieldValue,
} from "./values";

const entered = (value: number): FieldValue => enteredField(value);

describe("value states", () => {
  it("renders unknown values as a neutral dash", () => {
    expect(displayField(unknownField(), (value) => `₹${value}`)).toBe("—");
  });

  it("requires confirmation only for uncertain extracted values", () => {
    expect(needsConfirmation("entered")).toBe(false);
    expect(needsConfirmation("extracted_confident")).toBe(false);
    expect(needsConfirmation("extracted_uncertain")).toBe(true);
    expect(needsConfirmation("unknown")).toBe(false);
  });

  it("blocks calculation only when principal, EMI or tenure is unknown", () => {
    expect(
      canCalculateLoan({
        principal: entered(100_000),
        emi: entered(5_000),
        tenure: entered(24),
      }),
    ).toBe(true);
    expect(
      canCalculateLoan({
        principal: unknownField(),
        emi: entered(5_000),
        tenure: entered(24),
      }),
    ).toBe(false);
    expect(
      canCalculateLoan({
        principal: entered(0),
        emi: entered(5_000),
        tenure: entered(24),
      }),
    ).toBe(false);
  });
});

describe("numeric input parsing", () => {
  it("flags empty required fields", () => {
    expect(parseNumericInput("")).toEqual({ value: null, error: "empty" });
    expect(parseNumericInput("  ")).toEqual({ value: null, error: "empty" });
  });

  it("allows empty optional fields", () => {
    expect(parseNumericInput("", { allowEmpty: true })).toEqual({ value: null, error: null });
  });

  it("flags negative and non-numeric input", () => {
    expect(parseNumericInput("-5000")).toEqual({ value: null, error: "negative" });
    expect(parseNumericInput("5,00O")).toEqual({ value: null, error: "non_numeric" });
    expect(parseNumericInput("abc")).toEqual({ value: null, error: "non_numeric" });
  });

  it("parses Indian grouping", () => {
    expect(parseNumericInput("₹1,00,000")).toEqual({ value: 100_000, error: null });
  });

  it("parses decimal rates", () => {
    expect(parseRateInput("12.5%")).toEqual({ value: 12.5, error: null });
    expect(parseRateInput("")).toEqual({ value: null, error: null });
  });

  it("maps errors to plain messages", () => {
    expect(numericErrorMessage("empty")).toBe("Enter a value.");
    expect(numericErrorMessage("negative")).toBe("Use a positive number.");
    expect(numericErrorMessage("non_numeric")).toBe("Use numbers only.");
    expect(numericErrorMessage("zero")).toBe("Enter a value greater than zero.");
    expect(numericErrorMessage(null)).toBeNull();
  });

  it("anchors the caret to the digit count across regrouping", () => {
    expect(countDigits("1,00,000")).toBe(6);
    expect(countDigits("₹ 5,000")).toBe(4);
    // typing the 4th digit of "1,00|" + "0" -> "10,000", caret after 4 digits
    expect(caretAfterDigits("10,000", 4)).toBe(5);
    // caret at position 0 stays at 0
    expect(caretAfterDigits("1,00,000", 0)).toBe(0);
    // deleting a separator keeps the digit position, not the raw index
    expect(caretAfterDigits("1,00,000", 3)).toBe(4);
    // more digits requested than present clamps to the end
    expect(caretAfterDigits("5,000", 9)).toBe("5,000".length);
  });
});
