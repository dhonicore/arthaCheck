import { describe, expect, it } from "vitest";
import { auditFlagTitle, toAuditFlag } from "./m8-adapters";
import type { SemanticFlag } from "./m8-types";

function flag(overrides: Partial<SemanticFlag> = {}): SemanticFlag {
  return {
    id: "bundled_insurance",
    family: "bundled_insurance",
    severity: "amber",
    status: "potential",
    explanation: "Semantic review: an insurance premium is added to the loan amount.",
    clause_quote: "Insurance of Rs.4,800 is added to the loan.",
    rupee_impact: 4800,
    rupee_impact_label: "₹4,800 quoted insurance premium",
    citation_id: "kfsInsurance",
    confidence: "verify",
    source: {
      source_type: "pasted_text",
      quote: "Insurance of Rs.4,800 is added to the loan.",
      page: null,
      box: null,
      coordinate_reliable: false,
    },
    detection: "gemini_semantic",
    ...overrides,
  };
}

describe("RBI flag titles", () => {
  it("uses concise, family-specific titles instead of the first explanation sentence", () => {
    expect(auditFlagTitle(flag())).toBe("Insurance added to the loan");
    expect(
      auditFlagTitle(
        flag({
          family: "penal_charges",
          explanation: "Semantic review: penal interest is charged instead of a penal charge.",
        }),
      ),
    ).toBe("Penal interest instead of penal charges");
    expect(
      auditFlagTitle(
        flag({
          family: "foreclosure_lockin",
          explanation: "Semantic review: the floating-rate loan carries a prepayment penalty.",
        }),
      ),
    ).toBe("Foreclosure charge on a floating-rate loan");
    expect(
      auditFlagTitle(
        flag({
          family: "cooling_off",
          status: "confirmed",
          explanation: "Semantic review: the loan cannot be cancelled.",
        }),
      ),
    ).toBe("Cooling-off exit is blocked");
  });

  it("does not expose the semantic-review prefix or duplicate the explanation", () => {
    for (const family of [
      "bundled_insurance",
      "penal_charges",
      "foreclosure_lockin",
      "cooling_off",
    ] as const) {
      const result = toAuditFlag(flag({ family }));
      expect(result.title.startsWith("Semantic review")).toBe(false);
      expect(result.title.length).toBeLessThanOrEqual(50);
    }
  });

  it("leaves the audit finding itself unchanged", () => {
    const source = flag();
    const adapted = toAuditFlag(source);
    expect(adapted.explanation).toBe(source.explanation);
    expect(adapted.clauseQuote).toBe(source.clause_quote);
    expect(adapted.rupeeImpact).toBe(source.rupee_impact);
    expect(adapted.status).toBe(source.status);
    expect(adapted.severity).toBe(source.severity);
  });

  it("survives flags without source coordinates", () => {
    const adapted = toAuditFlag(
      flag({ source: null as unknown as SemanticFlag["source"] }),
    );
    expect(adapted.clauseBox).toBeUndefined();
    expect(adapted.boxSpace).toBeUndefined();
    expect(adapted.sourceType).toBeUndefined();
    expect(adapted.rupeeImpactLabel).toBe("₹4,800 quoted insurance premium");
  });
});
