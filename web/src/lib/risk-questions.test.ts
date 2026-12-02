import { describe, expect, it } from "vitest";
import { buildGeneralLenderChecks, sortFlagsByCost } from "./risk-questions";
import type { AuditFlag } from "./rbi-audit";

function flag(partial: Partial<AuditFlag> & { id: string }): AuditFlag {
  return {
    family: "bundled_insurance",
    title: partial.title ?? partial.id,
    severity: "amber",
    status: "potential",
    explanation: "",
    rupeeImpact: null,
    rupeeImpactLabel: "—",
    clauseQuote: "",
    citationId: "kfsValidity",
    detection: "clause_text_match",
    ...partial,
  } as AuditFlag;
}

describe("sortFlagsByCost", () => {
  it("orders confirmed concerns before potential ones", () => {
    const sorted = sortFlagsByCost([
      flag({ id: "a", status: "potential" }),
      flag({ id: "b", status: "confirmed" }),
    ]);
    expect(sorted.map((f) => f.id)).toEqual(["b", "a"]);
  });

  it("orders larger quantified impacts first, unquantified last", () => {
    const sorted = sortFlagsByCost([
      flag({ id: "unquantified", status: "confirmed", rupeeImpact: null }),
      flag({ id: "small", status: "confirmed", rupeeImpact: 500 }),
      flag({ id: "large", status: "confirmed", rupeeImpact: 5000 }),
    ]);
    expect(sorted.map((f) => f.id)).toEqual(["large", "small", "unquantified"]);
  });

  it("does not mutate the input order", () => {
    const input = [flag({ id: "a" }), flag({ id: "b" })];
    sortFlagsByCost(input);
    expect(input.map((f) => f.id)).toEqual(["a", "b"]);
  });
});

describe("buildGeneralLenderChecks", () => {
  it("grounds the fees question in the carried deduction total", () => {
    const checks = buildGeneralLenderChecks({ deductions: 5200, emi: 5000 });
    expect(checks[0].id).toBe("upfront-fees");
    expect(checks[0].question).toContain("₹5,200");
  });

  it("still offers non-alleging questions without deductions", () => {
    const checks = buildGeneralLenderChecks({ deductions: null, emi: 5000 });
    expect(checks.length).toBeGreaterThan(0);
    const joined = checks.map((c) => c.question).join(" ");
    expect(joined).not.toMatch(/states|requires|bars/i);
  });

  it("never asserts a charge, violation or policy", () => {
    const checks = buildGeneralLenderChecks({ deductions: 0, emi: 5000 });
    const joined = checks.map((c) => `${c.title} ${c.explainer} ${c.question}`).join(" ");
    expect(joined).not.toMatch(/will be charged|you owe|must pay|is illegal|violates/i);
  });
});
