import { describe, expect, it } from "vitest";
import {
  calculateLoan,
  effectiveAnnualYield,
  formatINR,
  formatPercent,
  parseINRInput,
  solveTrueApr,
} from "./math";

function aprOf(inputs: Parameters<typeof solveTrueApr>[0]): number {
  const result = solveTrueApr(inputs);
  if (!result.ok) throw new Error(result.error.message);
  return result.apr;
}

describe("math", () => {
  describe("formatINR", () => {
    it("formats with Indian grouping", () => {
      expect(formatINR(100000)).toBe("₹1,00,000");
      expect(formatINR(5000)).toBe("₹5,000");
      expect(formatPercent(18.24)).toBe("18.2%");
    });
  });

  describe("parseINRInput", () => {
    it("strips non-digits and returns a number", () => {
      expect(parseINRInput("₹1,00,000")).toBe(100000);
      expect(parseINRInput("abc")).toBe(0);
    });
  });

  describe("solveTrueApr", () => {
    it("matches the regression anchors from the existing UI", () => {
      expect(aprOf({ principal: 100_000, emi: 5_000, tenure: 24 })).toBeCloseTo(18.2, 1);
      expect(aprOf({ principal: 150_000, emi: 7_500, tenure: 24, deductions: 5_200 })).toBeCloseTo(21.8, 1);
      expect(aprOf({ principal: 125_000, emi: 5_800, tenure: 30 })).toBeCloseTo(27.4, 1);
    });

    it("returns 0% when total payback equals the cash received", () => {
      expect(aprOf({ principal: 100_000, emi: 10_000, tenure: 10 })).toBe(0);
      expect(aprOf({ principal: 100_000, emi: 5_000, tenure: 20, deductions: 0 })).toBe(0);
    });

    it("returns a typed error when payback is below the cash received", () => {
      const result = solveTrueApr({ principal: 100_000, emi: 2_000, tenure: 24 });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("payback_below_principal");
    });

    it("returns a typed error when deductions equal or exceed principal", () => {
      const equal = solveTrueApr({ principal: 100_000, emi: 5_000, tenure: 24, deductions: 100_000 });
      const above = solveTrueApr({ principal: 100_000, emi: 5_000, tenure: 24, deductions: 150_000 });
      expect(equal.ok).toBe(false);
      expect(above.ok).toBe(false);
      if (!equal.ok) expect(equal.error.code).toBe("deductions_exceed_principal");
      if (!above.ok) expect(above.error.code).toBe("deductions_exceed_principal");
    });

    it("handles zero deductions, one-month tenure and very large principal", () => {
      expect(aprOf({ principal: 100_000, emi: 5_000, tenure: 24, deductions: 0 })).toBeCloseTo(18.2, 1);
      expect(aprOf({ principal: 100_000, emi: 105_000, tenure: 1 })).toBeCloseTo(60, 5);
      const large = solveTrueApr({
        principal: 1_000_000_000_000,
        emi: 100_000_000_000,
        tenure: 12,
      });
      expect(large.ok).toBe(true);
      if (large.ok) {
        expect(Number.isFinite(large.apr)).toBe(true);
        expect(large.apr).toBeGreaterThan(0);
      }
    });

    it("returns a typed non-convergence error instead of NaN", () => {
      const result = solveTrueApr(
        { principal: 100_000, emi: 5_000, tenure: 24 },
        { maxIterations: 1 },
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("solver_non_convergence");
    });

    it("returns typed errors for invalid inputs", () => {
      const cases = [
        [{ principal: 0, emi: 5_000, tenure: 12 }, "principal_invalid"],
        [{ principal: Number.NaN, emi: 5_000, tenure: 12 }, "principal_invalid"],
        [{ principal: 100_000, emi: 0, tenure: 12 }, "emi_invalid"],
        [{ principal: 100_000, emi: 5_000, tenure: 0 }, "tenure_invalid"],
        [{ principal: 100_000, emi: 5_000, tenure: 12, deductions: -1 }, "deductions_invalid"],
      ] as const;
      for (const [input, code] of cases) {
        const result = solveTrueApr(input);
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.error.code).toBe(code);
      }
    });
  });

  describe("calculateLoan", () => {
    it("computes total payback, net cash, and interest/fees", () => {
      const result = calculateLoan({ principal: 100000, emi: 5000, tenure: 24 });
      expect(result.netCash).toBe(100000);
      expect(result.totalPayback).toBe(120000);
      expect(result.totalInterestAndFees).toBe(20000);
      expect(result.trueApr).toBeCloseTo(18.2, 1);
      expect(result.effectiveAnnualYield).toBeCloseTo(19.7, 1);
      expect(result.aprError).toBeNull();
    });

    it("subtracts upfront deductions from net cash and includes them in total interest & fees", () => {
      const result = calculateLoan({
        principal: 100000,
        emi: 5000,
        tenure: 24,
        deductions: 5200,
      });
      expect(result.netCash).toBe(94800);
      expect(result.totalInterestAndFees).toBe(25200);
    });

    it("keeps nominal APR and compounded yield as separate figures", () => {
      const result = calculateLoan({ principal: 100_000, emi: 5_000, tenure: 24 });
      expect(result.trueApr).not.toBeNull();
      expect(result.effectiveAnnualYield).not.toBeNull();
      expect(result.effectiveAnnualYield!).toBeGreaterThan(result.trueApr!);
      expect(effectiveAnnualYield(null)).toBeNull();
      expect(effectiveAnnualYield(0)).toBe(0);
    });

    it("exposes a typed error and a null APR when the schedule is invalid", () => {
      const result = calculateLoan({ principal: 100000, emi: 2000, tenure: 24 });
      expect(result.trueApr).toBeNull();
      expect(result.aprError?.code).toBe("payback_below_principal");
    });
  });
});
