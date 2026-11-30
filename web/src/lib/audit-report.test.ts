/** Downloadable audit summary: labels, privacy and determinism. */
import { describe, expect, it } from "vitest";
import {
  buildAuditReportText,
  type AuditReportInput,
} from "./audit-report";
import type { ExtractedFields, SemanticFlag } from "./m8-types";

function field(value: number | null, confidence: "high" | "verify", extra?: object) {
  return { value, confidence, source: { source_type: "pasted_text", quote: "q", page: null, box: null, coordinate_reliable: false, ...(extra ?? {}) }, requires_confirmation: confidence === "verify" };
}

const FIELDS = {
  principal: field(100_000, "high"),
  emi: field(5_000, "high"),
  tenure: field(24, "verify"),
  deductions: field(6_136, "verify", {
    derivation: "derived",
    derived_from: [
      { field: "processing_fee", value: 5_200, quote: "Processing fee: Rs.5,200." },
      { field: "processing_fee_gst", value: 936, quote: null },
    ],
  }),
  processing_fee: field(5_200, "high"),
  bundled_insurance: field(null, "verify"),
  stamp_duty: field(null, "verify"),
  other_charges: field(null, "verify"),
  advertised_rate: field(14, "verify"),
  needs_verification: [],
  math_ready: false,
} as unknown as ExtractedFields;

function flag(partial: Partial<SemanticFlag>): SemanticFlag {
  return {
    id: "x",
    family: "penal_charges",
    severity: "danger",
    status: "confirmed",
    explanation: "Semantic review: The KFS adds penal interest.",
    clause_quote: "Penal interest of 2% will be added to the rate on an overdue EMI.",
    rupee_impact: 410,
    rupee_impact_label: "₹410 estimated for one overdue EMI",
    citation_id: "penalCharges",
    confidence: "verify",
    source: { source_type: "pasted_text", quote: "Penal interest of 2%", page: null, box: null, coordinate_reliable: false },
    detection: "gemini_semantic",
    ...partial,
  } as SemanticFlag;
}

const BASE: AuditReportInput = {
  sourceLabel: "Sample KFS (fictional)",
  generatedAt: "2026-11-30T00:00:00.000Z",
  fields: FIELDS,
  fallbackFigures: null,
  apr: 23.7,
  netCash: 93_864,
  totalInterestAndFees: 26_136,
  flags: [
    flag({}),
    flag({
      id: "y",
      family: "cooling_off",
      severity: "danger",
      status: "potential",
      explanation: "Confirm the exit window.",
      rupee_impact: null,
      citation_id: "digitalLendingCoolingOff",
      clause_quote: "Name: Rahul Sharma must confirm; PAN ABCDE1234F on file.",
    } as Partial<SemanticFlag>),
  ],
  questions: [
    { family: "penal_charges", status: "confirmed", question: "Please confirm in writing." },
  ],
};

describe("audit report text", () => {
  it("labels verified, unverified, missing, calculated and derived values", () => {
    const text = buildAuditReportText(BASE);
    expect(text).toContain("Sanctioned amount: ₹1,00,000 [Verified]");
    expect(text).toContain("Tenure (months): 24 months [Needs verification]");
    expect(text).toContain("Insurance charge: Not found in the offer [Missing]");
    expect(text).toContain("True APR: 23.7%");
    expect(text).toContain("GST (18% of processing fee): ₹936 [Calculated]");
    expect(text).toContain("Upfront deductions: ₹6,136 [Derived total] — from: Processing fee ₹5,200; GST (18% of processing fee) ₹936");
  });

  it("distinguishes confirmed findings from potential concerns with evidence", () => {
    const text = buildAuditReportText(BASE);
    expect(text).toContain("[Confirmed] Penal charges (danger)");
    expect(text).toContain("[To verify] Cooling-off exit (danger)");
    expect(text).toContain("Fair Lending Practice - Penal Charges in Loan Accounts (RBI/2023-24/53");
    expect(text).toContain('KFS quote: "Penal interest of 2% will be added to the rate on an overdue EMI."');
  });

  it("scrubs identifiers from cited quotes", () => {
    const text = buildAuditReportText(BASE);
    expect(text).not.toContain("ABCDE1234F");
    expect(text).not.toContain("Rahul Sharma");
    expect(text).toContain("PAN-XXXXX");
  });

  it("excludes salary, raw documents and credentials by construction", () => {
    const text = buildAuditReportText(BASE);
    for (const needle of ["₹40,000", "₹24,000", "Salary", "password", "api_key", "GEMINI"]) {
      expect(text).not.toContain(needle);
    }
    expect(text).toContain("no salary, identifiers, raw documents or credentials");
    expect(text).toContain("LENDER QUESTIONS");
    expect(text).toContain("1. [Confirmed] Please confirm in writing.");
  });

  it("handles empty findings, questions and missing calculations", () => {
    const text = buildAuditReportText({
      ...BASE,
      apr: null,
      netCash: null,
      totalInterestAndFees: null,
      flags: [],
      questions: [],
    });
    expect(text).toContain("Not calculated — figures missing");
    expect(text).toContain("No red-flag findings in this audit.");
    expect(text).toContain("No lender questions");
  });

  it("falls back to carried figures as unverified when no audit is attached", () => {
    const text = buildAuditReportText({
      ...BASE,
      fields: null,
      fallbackFigures: { principal: 100_000, emi: 5_000, tenure: null, deductions: 5_200 },
      flags: [],
      questions: [],
    });
    expect(text).toContain("Sanctioned amount: ₹1,00,000 [Needs verification]");
    expect(text).toContain("Tenure: Not found in the offer [Missing]");
    expect(text).toContain("Fee itemisation needs the Screen 1 audit");
  });

  it("is deterministic for the same input", () => {
    expect(buildAuditReportText(BASE)).toBe(buildAuditReportText(BASE));
  });
});
