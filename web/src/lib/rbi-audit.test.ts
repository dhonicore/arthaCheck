import { describe, expect, it } from "vitest";
import { auditKfsText } from "./rbi-audit";
import { SAMPLE_KFS_TEXT } from "./sample-kfs";

const context = { principal: 100_000, emi: 5_000, sourceLabel: "Sample KFS", tenure: 24 };

describe("RBI red-flag audit", () => {
  const audit = auditKfsText(SAMPLE_KFS_TEXT, context);

  it("detects all four required flag families", () => {
    expect(audit.flags.map((flag) => flag.family)).toEqual([
      "penal_charges",
      "foreclosure_lockin",
      "cooling_off",
      "bundled_insurance",
    ]);
  });

  it("separates confirmed mismatches from potential flags", () => {
    const byFamily = Object.fromEntries(audit.flags.map((flag) => [flag.family, flag]));
    expect(byFamily.penal_charges.status).toBe("potential");
    expect(byFamily.foreclosure_lockin.status).toBe("potential");
    expect(byFamily.cooling_off.status).toBe("potential");
    expect(byFamily.bundled_insurance.status).toBe("potential");
  });

  it("attaches a clause quote, severity, rupee impact and RBI citation to every flag", () => {
    for (const flag of audit.flags) {
      expect(flag.clauseQuote.length).toBeGreaterThan(0);
      expect(SAMPLE_KFS_TEXT).toContain(flag.clauseQuote);
      expect(["amber", "danger"]).toContain(flag.severity);
      expect(flag.rupeeImpactLabel.length).toBeGreaterThan(0);
      expect(flag.citationId).toBeTruthy();
      expect(flag.detection).toBe("clause_text_match");
    }
  });

  it("computes rupee impacts from the submitted figures without an LLM", () => {
    const byFamily = Object.fromEntries(audit.flags.map((flag) => [flag.family, flag]));
    expect(byFamily.bundled_insurance.rupeeImpact).toBe(4800);
    expect(byFamily.penal_charges.rupeeImpact).toBe(8);
    expect(byFamily.foreclosure_lockin.rupeeImpact).toBe(2000);
    expect(byFamily.cooling_off.rupeeImpact).toBe(5000);
  });

  it("runs the three hardcoded checks with verified citations", () => {
    const byId = Object.fromEntries(audit.checks.map((check) => [check.id, check]));
    expect(byId.quote_validity.status).toBe("confirmed");
    expect(byId.cooling_off_disclosure.status).toBe("confirmed");
    expect(byId.unstated_charges.status).toBe("confirmed");
    expect(byId.quote_validity.detail).toContain("2 working days");
    expect(byId.quote_validity.citationId).toBe("kfsValidity");
    expect(byId.cooling_off_disclosure.citationId).toBe("digitalLendingCoolingOff");
    expect(byId.unstated_charges.citationId).toBe("kfsUnstatedCharges");
  });

  it("does not invent violations when the text meets the cited rules", () => {
    const clean = [
      "Validity: This offer is valid for at least 3 working days.",
      "Cooling-off: the borrower may exit without penalty within the disclosed cooling-off period.",
      "Penal charges are disclosed in the KFS and are not added to interest.",
      "Foreclosure: permitted as per the KFS disclosure.",
      "All fees and charges are listed in the KFS.",
    ].join("\n");
    const result = auditKfsText(clean, context);
    expect(result.flags).toHaveLength(0);
    const byId = Object.fromEntries(result.checks.map((check) => [check.id, check]));
    expect(byId.quote_validity.status).toBe("pass");
    expect(byId.cooling_off_disclosure.status).toBe("potential");
  });
});
