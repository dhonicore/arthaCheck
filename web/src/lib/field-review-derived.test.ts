/** Derived-total display helpers: labels, values and evidence filtering. */
import { describe, expect, it } from "vitest";
import {
  derivedComponentLabel,
  derivedComponents,
  formatComponentValue,
} from "./field-review";

describe("derivedComponentLabel", () => {
  it("names the GST and net-disbursement components", () => {
    expect(derivedComponentLabel("processing_fee_gst")).toBe("GST (18% of processing fee)");
    expect(derivedComponentLabel("net_disbursement")).toBe("Net disbursed");
  });

  it("reuses canonical field labels and falls back to words", () => {
    expect(derivedComponentLabel("processing_fee")).toBe("Processing fee");
    expect(derivedComponentLabel("bundled_insurance")).toBe("Insurance charge");
    expect(derivedComponentLabel("mystery_fee")).toBe("mystery fee");
  });
});

describe("formatComponentValue", () => {
  it("formats money, rates and missing values", () => {
    expect(formatComponentValue("processing_fee", 2000)).toBe("₹2,000");
    expect(formatComponentValue("advertised_rate", 15)).toBe("15%");
    expect(formatComponentValue("processing_fee", null)).toBe("—");
    expect(formatComponentValue("processing_fee", Number.NaN)).toBe("—");
  });
});

describe("derivedComponents", () => {
  it("returns evidence only for derived sources", () => {
    expect(derivedComponents(null)).toEqual([]);
    expect(derivedComponents(undefined)).toEqual([]);
    expect(derivedComponents({ derivation: "verbatim", derived_from: null })).toEqual([]);
    expect(
      derivedComponents({
        derivation: "derived",
        derived_from: [
          { field: "processing_fee", value: 2000, quote: "Processing fee Rs.2,000" },
          { field: "stamp_duty", value: null, quote: null },
        ],
      }),
    ).toEqual([{ field: "processing_fee", value: 2000, quote: "Processing fee Rs.2,000" }]);
  });
});
