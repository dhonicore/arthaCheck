import { describe, expect, it } from "vitest";
import { hasResidualPii, scrubPii } from "./pii-scrubber";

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

  it("masks email, address, DOB, IFSC and borrower identifiers", () => {
    const raw = [
      "Name: Aarav Sharma",
      "Email: aarav.sharma@example.com",
      "Address: 42 MG Road, Pune 411001",
      "DOB: 15 August 1990",
      "IFSC: HDFC0001234",
      "Customer ID: CUST-998877",
      "Mobile: +91 98765 43210",
      "Account: 12345678",
    ].join("\n");
    const result = scrubPii(raw);
    expect(result.safeToTransmit).toBe(true);
    for (const value of [
      "Aarav Sharma",
      "aarav.sharma@example.com",
      "42 MG Road",
      "15 August 1990",
      "HDFC0001234",
      "CUST-998877",
      "98765 43210",
      "12345678",
    ]) {
      expect(result.text).not.toContain(value);
    }
  });

  it("leaves financial figures intact", () => {
    const result = scrubPii("Sanctioned ₹1,00,000; EMI ₹5,000; tenure 24 months; fee ₹5,200");
    expect(result.scrubbed).toBe(false);
    expect(result.text).toBe("Sanctioned ₹1,00,000; EMI ₹5,000; tenure 24 months; fee ₹5,200");
    expect(result.safeToTransmit).toBe(true);
  });

  it("fails closed when a high-confidence identifier survives", () => {
    // 19 contiguous digits exceed the account pattern's upper bound and must
    // be caught by the residual scan rather than silently transmitted.
    const result = scrubPii("Reference 1234567890123456789");
    expect(result.residualCategories).toContain("Long digit run");
    expect(result.safeToTransmit).toBe(false);
    expect(hasResidualPii(result.text)).toBe(true);
  });

  it("is idempotent on redacted output", () => {
    const once = scrubPii("PAN: ABCDE1234F, email aarav@example.com");
    const twice = scrubPii(once.text);
    expect(twice.text).toBe(once.text);
    expect(twice.safeToTransmit).toBe(true);
  });

  it("reports when no PII is found", () => {
    const result = scrubPii("Loan EMI is ₹5,000 for 24 months");
    expect(result.scrubbed).toBe(false);
    expect(result.redactions).toHaveLength(0);
    expect(result.safeToTransmit).toBe(true);
  });
});
