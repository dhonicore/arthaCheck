import { describe, expect, it } from "vitest";
import { calculateLoan } from "./math";
import {
  advertisedRateGap,
  buildDeductionRows,
  calculateReceipt,
  EMPTY_BREAKDOWN,
  formatAdvertisedGap,
  gstFor,
  haircutRatios,
} from "./receipt";

const base = { principal: 100_000, emi: 5_000, tenure: 24, deductions: 5_200 };

describe("receipt math and edge cases", () => {
  it("computes GST at 18% of the processing fee, rounded to whole rupees", () => {
    expect(gstFor(0)).toBe(0);
    expect(gstFor(5_000)).toBe(900);
    expect(gstFor(1_234)).toBe(222);
    expect(gstFor(Number.NaN)).toBe(0);
  });

  it("keeps itemised rows summing exactly to the haircut", () => {
    const { rows, overflow } = buildDeductionRows(
      { processingFee: 4_000, bundledInsurance: 1_000, stampDuty: 0, other: 0 },
      6_200,
    );
    const sum = rows.reduce((total, row) => total + row.amount, 0);
    expect(sum).toBe(6_200); // 4000 + 720 GST + 1000 + 480 unnamed
    expect(overflow).toBe(0);
  });

  it("shows the whole unknown amount as unnamed when nothing is itemised", () => {
    const { rows, unspecified } = buildDeductionRows(EMPTY_BREAKDOWN, 5_200);
    expect(unspecified).toBe(5_200);
    expect(rows.filter((row) => row.amount > 0)).toHaveLength(1);
    expect(rows.reduce((total, row) => total + row.amount, 0)).toBe(5_200);
  });

  it("reports an overflow when itemised charges exceed the entered total", () => {
    const result = buildDeductionRows(
      { processingFee: 10_000, bundledInsurance: 0, stampDuty: 0, other: 0 },
      5_200,
    );
    expect(result.overflow).toBeGreaterThan(0);
    expect(result.unspecified).toBe(0);
  });

  it("delegates all arithmetic to the shared verified engine", () => {
    const receipt = calculateReceipt(base);
    expect(receipt).toEqual(calculateLoan(base));
    expect(receipt.netCash).toBe(94_800);
    expect(receipt.totalPayback).toBe(120_000);
  });

  it("never gates APR on itemisation", () => {
    const receipt = calculateReceipt(base);
    expect(receipt.trueApr).not.toBeNull();
    expect(receipt.trueApr).toBeCloseTo(23.7, 1);
  });

  it("raises True APR when upfront deductions reduce net disbursal", () => {
    const withoutFees = calculateReceipt({ ...base, deductions: 0 }).trueApr;
    const withFees = calculateReceipt(base).trueApr;
    expect(withoutFees).not.toBeNull();
    expect(withFees).not.toBeNull();
    expect(withFees!).toBeGreaterThan(withoutFees!);
  });

  it("returns typed errors instead of inventing values", () => {
    expect(calculateReceipt({ ...base, principal: 0 }).aprError?.code).toBe("principal_invalid");
    expect(calculateReceipt({ ...base, emi: 0 }).aprError?.code).toBe("emi_invalid");
    expect(calculateReceipt({ ...base, tenure: 0 }).aprError?.code).toBe("tenure_invalid");
    const excessive = calculateReceipt({ ...base, deductions: 150_000 });
    expect(excessive.netCash).toBe(0);
    expect(excessive.aprError?.code).toBe("deductions_exceed_principal");
  });

  it("clamps the haircut bar when deductions exceed the sanctioned amount", () => {
    expect(haircutRatios(100_000, 5_200)).toEqual({
      creditedPercent: 95,
      deductionsPercent: 5,
      clamped: false,
    });
    expect(haircutRatios(100_000, 150_000)).toEqual({
      creditedPercent: 0,
      deductionsPercent: 100,
      clamped: true,
    });
    expect(haircutRatios(0, 1_000).clamped).toBe(true);
  });

  it("shows the quoted-vs-effective gap only when an advertised rate is filled", () => {
    expect(advertisedRateGap(21.8, null)).toBeNull();
    expect(advertisedRateGap(21.8, undefined)).toBeNull();
    expect(advertisedRateGap(21.8, 12)).toBeCloseTo(9.8, 5);
    expect(advertisedRateGap(21.8, 21.8)).toBeCloseTo(0, 5);
    expect(formatAdvertisedGap(9.8)).toBe("9.8 pts above quoted rate");
    expect(formatAdvertisedGap(-2)).toBe("2.0 pts below quoted rate");
    expect(formatAdvertisedGap(0.01)).toBe("In line with quoted rate");
    expect(formatAdvertisedGap(null)).toBeNull();
  });
});
