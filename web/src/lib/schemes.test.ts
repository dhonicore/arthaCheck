import { describe, expect, it } from "vitest";
import {
  compareSchemes,
  emiForRate,
  GOVERNMENT_SCHEMES,
  shouldShowGovtMatcher,
} from "./schemes";

const loan = {
  principal: 100_000,
  tenure: 24,
  apr: 23.7,
  purpose: "business" as const,
  newActivity: "yes" as const,
  hasOfficialDocument: "yes" as const,
};

describe("M6 government-credit comparison (AC-M6.3 / AC-M6.4)", () => {
  it("compares all four schemes from the union of both specs, with official sources", () => {
    expect(GOVERNMENT_SCHEMES.map((scheme) => scheme.id)).toEqual([
      "pm_mudra",
      "pmegp",
      "pm_svanidhi",
      "pmay_u2",
    ]);
    for (const scheme of GOVERNMENT_SCHEMES) {
      expect(scheme.officialUrl).toMatch(/^https:\/\//);
      expect(scheme.verifiedFacts.length).toBeGreaterThan(0);
    }
  });

  it("solves EMI golden vectors deterministically", () => {
    expect(emiForRate(100_000, 12, 24)).toBe(4_707);
    expect(emiForRate(100_000, 0, 12)).toBe(8_333);
    expect(emiForRate(0, 12, 24)).toBeNull();
    expect(emiForRate(100_000, -1, 24)).toBeNull();
  });

  it("shows exact monthly savings at a disclosed common reference rate", () => {
    const rows = compareSchemes(loan);
    const byId = Object.fromEntries(rows.map((row) => [row.scheme.id, row]));

    expect(byId.pm_mudra.monthlySaving).toBe(0);
    expect(byId.pmegp.monthlySaving).toBe(791); // ₹5,272 → ₹4,481 after official 15% margin money
    expect(byId.pmay_u2.monthlySaving).toBeNull(); // purpose does not match a business loan
    const vending = compareSchemes({ ...loan, purpose: "vending" });
    const svanidhi = vending.find((row) => row.scheme.id === "pm_svanidhi");
    expect(svanidhi?.monthlySaving).toBe(52); // capped ₹15,000; 23.7% → 16.7%
    expect(svanidhi?.referenceEmi).toBe(739);
    expect(svanidhi?.assumption).toContain("True APR");
    expect(byId.pmegp.assumption).toContain("Not an offer");
  });

  it("never claims eligibility and collapses for Personal", () => {
    const rows = compareSchemes({ ...loan, purpose: "personal" });
    expect(rows.every((row) => row.status === "not_for_this_purpose")).toBe(true);
    expect(rows.every((row) => row.monthlySaving === null)).toBe(true);
    expect(rows.every((row) => !/eligible|approved|qualify/i.test(row.reason))).toBe(true);
  });

  it("routes home-repair and street-vending purposes and gates on the two screening toggles", () => {
    const home = compareSchemes({ ...loan, purpose: "home" });
    expect(home.find((row) => row.scheme.id === "pmay_u2")?.monthlySaving).toBe(197);
    expect(home.find((row) => row.scheme.id === "pmegp")?.status).toBe("not_for_this_purpose");

    const vending = compareSchemes({ ...loan, purpose: "vending" });
    expect(vending.find((row) => row.scheme.id === "pm_svanidhi")?.status).toBe("worth_checking");
    expect(vending.find((row) => row.scheme.id === "pm_mudra")?.status).toBe("not_for_this_purpose");

    const missingDoc = compareSchemes({ ...loan, hasOfficialDocument: "no" });
    expect(
      missingDoc
        .filter((row) => row.scheme.purposes.includes("business"))
        .every((row) => row.status === "check_conditions"),
    ).toBe(true);
    const existingUnit = compareSchemes({ ...loan, newActivity: "no" });
    expect(existingUnit.find((row) => row.scheme.id === "pmegp")?.status).toBe("check_conditions");
  });

  it("applies published income, area and borrower conditions without claiming eligibility", () => {
    const home = compareSchemes({ ...loan, purpose: "home", annualIncome: 1_000_000 });
    const pmay = home.find((row) => row.scheme.id === "pmay_u2");
    expect(pmay?.status).toBe("check_conditions");
    expect(pmay?.reason).toContain("₹9 lakh");

    const rural = compareSchemes({ ...loan, area: "rural" });
    const pmegp = rural.find((row) => row.scheme.id === "pmegp");
    expect(pmegp?.assumption).toContain("25% general-category margin money (rural)");
    expect(pmegp?.monthlySaving).toBeGreaterThan(791);

    const ruralVending = compareSchemes({ ...loan, purpose: "vending", area: "rural" });
    expect(ruralVending.find((row) => row.scheme.id === "pm_svanidhi")?.status).toBe(
      "check_conditions",
    );
    expect(
      [...home, ...rural, ...ruralVending].every((row) => !/eligible|approved|qualify/i.test(row.reason)),
    ).toBe(true);
  });

  it("triggers only on >15% True APR or amber/red FOIR", () => {
    expect(shouldShowGovtMatcher({ apr: 15, foirZone: "safe" })).toBe(false);
    expect(shouldShowGovtMatcher({ apr: 15.1, foirZone: "safe" })).toBe(true);
    expect(shouldShowGovtMatcher({ apr: null, foirZone: "caution" })).toBe(true);
    expect(shouldShowGovtMatcher({ apr: null, foirZone: "danger" })).toBe(true);
    expect(shouldShowGovtMatcher({ apr: null, foirZone: "safe" })).toBe(false);
  });
});
