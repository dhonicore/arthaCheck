import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { calculateLoan, solveTrueApr } from "./math";
import { gstFor } from "./receipt";
import { calculateSurvival } from "./survival";
import { monthsToSave } from "./actions";
import { compareSchemes, emiForRate } from "./schemes";
import { costPerHundred } from "./comparison";

const vectors = JSON.parse(
  readFileSync(new URL("../../../docs/finance-golden-vectors.json", import.meta.url), "utf8"),
) as {
  vectors: { id: string; inputs: Record<string, unknown>; expected: Record<string, unknown> }[];
};
const byId = (id: string) => {
  const found = vectors.vectors.find((item) => item.id === id);
  if (!found) throw new Error(`Missing golden vector ${id}`);
  return found;
};

describe("M7 shared golden vectors — UI engines match the canonical Python services", () => {
  it("net disbursal itemisation matches", () => {
    const v = byId("net-disbursal-itemised");
    const b = v.inputs.breakdown as Record<string, number>;
    const total = b.processingFee + gstFor(b.processingFee) + b.bundledInsurance + b.stampDuty + b.other;
    expect(gstFor(b.processingFee)).toBe(v.expected.gst);
    expect(total).toBe(v.expected.specified);
    expect((v.inputs.principal as number) - total).toBe(v.expected.netCash);
  });

  it("all APR vectors match", () => {
    for (const id of ["apr-sample", "apr-zero-fee", "apr-zero-interest", "apr-fee-heavy"]) {
      const v = byId(id);
      const inputs = v.inputs as Record<string, number>;
      const solved = solveTrueApr(inputs as never);
      expect(solved.ok).toBe(true);
      if (solved.ok) {
        expect(solved.apr).toBeCloseTo(v.expected.apr as number, 7);
        const loan = calculateLoan(inputs as never);
        expect(loan.effectiveAnnualYield).toBeCloseTo(v.expected.eay as number, 7);
      }
    }
  });

  it("full sample-loan result and cost-per-₹100 match", () => {
    const v = byId("apr-sample");
    const result = calculateLoan(v.inputs as never);
    expect(result.netCash).toBe(v.expected.netCash);
    expect(result.totalPayback).toBe(v.expected.totalPayback);
    expect(result.totalInterestAndFees).toBe(v.expected.totalInterestAndFees);
    expect(result.trueApr).toBeCloseTo(v.expected.apr as number, 7);
    expect(result.effectiveAnnualYield).toBeCloseTo(v.expected.eay as number, 7);
    expect(costPerHundred(result)).toBeCloseTo(v.expected.costPerHundred as number, 8);
  });

  it("EMI vectors match", () => {
    const v = byId("emi-for-rate");
    (v.inputs as unknown as Record<string, number>[]).forEach((inputs, index) => {
      expect(emiForRate(inputs.principal, inputs.annualPercent, inputs.months)).toBe(
        (v.expected as unknown as number[])[index],
      );
    });
  });

  it("FOIR boundary vectors match", () => {
    const v = byId("foir-boundaries");
    (v.inputs as unknown as Record<string, number>[]).forEach((inputs, index) => {
      const result = calculateSurvival({
        salary: inputs.salary,
        expenses: 0,
        existingEmis: inputs.existingEmis,
        newEmi: inputs.newEmi,
      });
      const expected = (v.expected as unknown as Record<string, unknown>[])[index];
      expect(result.foir).toBeCloseTo(expected.foir as number, 9);
      expect(result.foirZone).toBe(expected.zone);
      expect(result.foirStatusLabel).toBe(expected.label);
    });
  });

  it("survival, stress and zero-income vectors match", () => {
    const golden = byId("survival-golden");
    const included = calculateSurvival(golden.inputs as never);
    expect(included.foir).toBeCloseTo(golden.expected.foir as number, 9);
    expect(included.upiLeakage).toBe(golden.expected.upiLeakage);
    expect(included.plannedSurplus).toBe(golden.expected.plannedSurplus);
    expect(included.realWorldSurplus).toBe(golden.expected.realWorldSurplus);
    expect(included.shockSurplus).toBe(golden.expected.shockSurplus);

    const excluded = byId("survival-savings-excluded");
    const off = calculateSurvival({ ...golden.inputs, includePlannedSavings: false } as never);
    for (const [key, value] of Object.entries(excluded.expected)) {
      expect(off[key as keyof typeof off]).toBe(value);
    }

    const payDrop = byId("survival-pay-drop");
    const dropped = calculateSurvival(payDrop.inputs as never);
    expect(dropped.shockBuffer).toBe(payDrop.expected.shockBuffer);
    expect(dropped.shockSurplus).toBe(payDrop.expected.shockSurplus);

    const extremes = byId("stress-extremes");
    const stressed = calculateSurvival(extremes.inputs as never);
    for (const [key, value] of Object.entries(extremes.expected)) {
      expect(stressed[key as keyof typeof stressed]).toBe(value);
    }

    const zero = byId("zero-income");
    const missing = calculateSurvival(zero.inputs as never);
    expect(missing.foir).toBeNull();
    const resultKeys: Record<string, keyof typeof missing> = {
      zone: "foirZone",
      label: "foirStatusLabel",
    };
    for (const [key, value] of Object.entries(zero.expected)) {
      expect(missing[resultKeys[key] ?? (key as keyof typeof missing)]).toBe(value);
    }
  });

  it("save-instead and scheme vectors match", () => {
    const saved = byId("save-instead");
    const inputs = saved.inputs as Record<string, number>;
    const target = inputs.principal - inputs.deductions;
    expect(target).toBe(saved.expected.target);
    expect(monthsToSave(target, inputs.emi)).toBe(saved.expected.months);
    expect(monthsToSave(100_000, inputs.emi)).toBe(saved.expected.boundaryAt100000);

    const schemes = byId("scheme-comparison");
    const loanInputs = schemes.inputs as Record<string, number | string>;
    for (const purpose of ["business", "vending", "home"] as const) {
      const rows = compareSchemes({
        ...loanInputs,
        purpose,
        newActivity: "yes",
        hasOfficialDocument: "yes",
      } as never);
      const expected = (schemes.expected as unknown as Record<string, Record<string, unknown>[]>)[purpose];
      expect(rows.map((row) => row.scheme.id)).toEqual(expected.map((row) => row.id));
      expect(rows.map((row) => row.status)).toEqual(expected.map((row) => row.status));
      expect(rows.map((row) => row.monthlySaving)).toEqual(expected.map((row) => row.saving));
    }
  });
});
