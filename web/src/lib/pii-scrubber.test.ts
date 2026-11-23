import { describe, expect, it } from "vitest";
import { scrubPii } from "./pii-scrubber";

describe("pii-scrubber", () => {
  it("masks PAN numbers", () => {
    const result = scrubPii("PAN is ABCDE1234F");
    expect(result.text).not.toContain("ABCDE1234F");
    expect(result.redactions).toContain("PAN");
  });

  it("masks Aadhaar numbers", () => {
    const result = scrubPii("Aadhaar 1234 5678 9012");
    expect(result.text).not.toContain("1234 5678 9012");
    expect(result.redactions).toContain("Aadhaar");
  });

  it("masks phone numbers", () => {
    const result = scrubPii("Call 9876543210");
    expect(result.text).not.toContain("9876543210");
    expect(result.redactions).toContain("Phone");
  });

  it("reports when no PII is found", () => {
    const result = scrubPii("Loan EMI is ₹5,000 for 24 months");
    expect(result.scrubbed).toBe(false);
    expect(result.redactions).toHaveLength(0);
  });
});
