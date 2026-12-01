import { describe, expect, it } from "vitest";
import { calculateLoan } from "./math";
import { compareOffers, costPerHundred, formatCostPerHundred } from "./comparison";

describe("offer comparison", () => {
  it("computes interest and fees per ₹100 of cash received", () => {
    const result = calculateLoan({ principal: 100_000, emi: 5_000, tenure: 24 });
    expect(costPerHundred(result)).toBeCloseTo(20, 5);
    expect(formatCostPerHundred(20)).toBe("₹20.0");
    expect(formatCostPerHundred(null)).toBe("—");
  });

  it("reports an APR gap in percentage points and a winner", () => {
    const left = calculateLoan({ principal: 100_000, emi: 5_000, tenure: 24 });
    const right = calculateLoan({ principal: 125_000, emi: 5_800, tenure: 30 });
    const comparison = compareOffers(left, right);
    expect(comparison.aprGap).toBeCloseTo(9.2, 1);
    expect(comparison.sameApr).toBe(false);
    expect(comparison.lowerApr).toBe("left");
    expect(comparison.higherLabel).toBe("Offer B");
    expect(comparison.headline).toBe("Offer B costs 9.2 percentage points more.");
  });

  it("reports the sample gap at the displayed precision", () => {
    const left = calculateLoan({
      principal: 100_000,
      emi: 5_000,
      tenure: 24,
      deductions: 5_200,
    });
    const right = calculateLoan({ principal: 125_000, emi: 5_800, tenure: 30 });
    const comparison = compareOffers(left, right);
    expect(left.trueApr?.toFixed(1)).toBe("23.7");
    expect(right.trueApr?.toFixed(1)).toBe("27.4");
    expect(comparison.displayedAprGap).toBeCloseTo(3.7, 5);
    expect(comparison.headline).toBe("Offer B costs 3.7 percentage points more.");
  });

  it("reads about the same under 0.05 points", () => {
    const left = { ...calculateLoan({ principal: 100_000, emi: 5_000, tenure: 24 }), trueApr: 18.2 };
    const right = { ...left, trueApr: 18.22 };
    const comparison = compareOffers(left, right);
    expect(comparison.sameApr).toBe(true);
    expect(comparison.lowerApr).toBeNull();
    expect(comparison.higherLabel).toBeNull();
    expect(comparison.headline).toBe("Both offers cost about the same.");
  });

  it("marks totals as not comparable when principal or tenure differ", () => {
    const left = calculateLoan({ principal: 100_000, emi: 5_000, tenure: 24 });
    const right = calculateLoan({ principal: 125_000, emi: 5_800, tenure: 30 });
    const comparison = compareOffers(left, right);
    expect(comparison.totalsComparable).toBe(false);
    expect(comparison.principalGap).toBe(25_000);
    expect(comparison.tenureGap).toBe(6);
  });

  it("does not invent a winner when an APR is unavailable", () => {
    const left = calculateLoan({ principal: 100_000, emi: 5_000, tenure: 24 });
    const right = calculateLoan({ principal: 100_000, emi: 2_000, tenure: 24 });
    const comparison = compareOffers(left, right);
    expect(right.trueApr).toBeNull();
    expect(comparison.lowerApr).toBeNull();
    expect(comparison.headline).toContain("APR is unavailable for Offer B");
  });
});
