import { describe, expect, it } from "vitest";
import {
  calculateLoan,
  formatINR,
  getAprSemanticColor,
  parseINRInput,
  solveTrueApr,
} from "./math";

describe("math", () => {
  describe("formatINR", () => {
    it("formats with Indian grouping", () => {
      expect(formatINR(100000)).toBe("₹1,00,000");
      expect(formatINR(5000)).toBe("₹5,000");
    });
  });

  describe("parseINRInput", () => {
    it("strips non-digits and returns a number", () => {
      expect(parseINRInput("₹1,00,000")).toBe(100000);
      expect(parseINRInput("abc")).toBe(0);
    });
  });

  describe("solveTrueApr", () => {
    it("returns 0 when total payback equals principal", () => {
      expect(solveTrueApr({ principal: 100000, emi: 10000, tenure: 10 })).toBe(0);
    });

    it("returns null for invalid inputs", () => {
      expect(solveTrueApr({ principal: 0, emi: 5000, tenure: 12 })).toBeNull();
      expect(solveTrueApr({ principal: 100000, emi: 0, tenure: 12 })).toBeNull();
    });

    it("approximates a known EMI schedule", () => {
      // ₹1,00,000, ₹5,000 x 24 => roughly 18.2% p.a. effective
      const apr = solveTrueApr({ principal: 100000, emi: 5000, tenure: 24 });
      expect(apr).not.toBeNull();
      expect(apr).toBeGreaterThan(17);
      expect(apr).toBeLessThan(20);
    });

    it("increases True APR when upfront deductions reduce net disbursal", () => {
      const noFeeApr = solveTrueApr({ principal: 100000, emi: 5000, tenure: 24, deductions: 0 });
      const withFeeApr = solveTrueApr({ principal: 100000, emi: 5000, tenure: 24, deductions: 5200 });
      expect(noFeeApr).not.toBeNull();
      expect(withFeeApr).not.toBeNull();
      expect(withFeeApr!).toBeGreaterThan(noFeeApr!);
    });
  });

  describe("calculateLoan", () => {
    it("computes total payback, net cash, and interest/fees", () => {
      const result = calculateLoan({ principal: 100000, emi: 5000, tenure: 24 });
      expect(result.netCash).toBe(100000);
      expect(result.totalPayback).toBe(120000);
      expect(result.totalInterestAndFees).toBe(20000);
      expect(result.trueApr).toBeGreaterThan(0);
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
  });

  describe("getAprSemanticColor", () => {
    it("maps APR thresholds to safe, caution, and danger tokens", () => {
      expect(getAprSemanticColor(null)).toBe("text-muted-ink");
      expect(getAprSemanticColor(12.5)).toBe("text-safe");
      expect(getAprSemanticColor(18.2)).toBe("text-caution");
      expect(getAprSemanticColor(24.1)).toBe("text-danger");
    });
  });
});
