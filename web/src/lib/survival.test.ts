import { describe, expect, it } from "vitest";
import {
  buildShockWarning,
  calculateSurvival,
  classifyFoirZone,
  DEFAULT_SURVIVAL_INPUTS,
  didCrossPositiveToNegative,
  EXPENSE_PRESETS,
  formatFoirStatusLabel,
  formatSurvivalCopy,
  SAVINGS_MICRO_NOTE,
  SHOCK_BUFFER_NOTE,
  SHOCK_CIBIL_WARNING,
  stepAmount,
} from "./survival";

describe("M5 cashflow survival & FOIR deterministic engine", () => {
  it("excludes planned savings by default and keeps them separate from EMIs (AC-M5.1)", () => {
    expect(DEFAULT_SURVIVAL_INPUTS.includePlannedSavings).toBe(false);
    expect(SAVINGS_MICRO_NOTE).toBe(
      "Kept separate because you can pause savings in an emergency, but you cannot pause an EMI.",
    );

    const withoutSavings = calculateSurvival({
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
      plannedSavings: 4_000,
      includePlannedSavings: false,
    });
    expect(withoutSavings.savingsApplied).toBe(0);
    expect(withoutSavings.totalEmis).toBe(8_000);
    expect(withoutSavings.foir).toBeCloseTo(20, 5);
    expect(withoutSavings.plannedSurplus).toBe(8_000);
    expect(withoutSavings.realWorldSurplus).toBe(4_400);
    expect(withoutSavings.shockSurplus).toBe(-600);

    const withSavings = calculateSurvival({
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
      plannedSavings: 4_000,
      includePlannedSavings: true,
    });
    expect(withSavings.savingsApplied).toBe(4_000);
    // FOIR never includes savings — only existing EMI + new EMI over net salary
    expect(withSavings.totalEmis).toBe(8_000);
    expect(withSavings.foir).toBeCloseTo(20, 5);
  });

  it("uses an editable usual-month buffer instead of a hidden 15% constant", () => {
    const base = calculateSurvival({
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
    });
    const zero = calculateSurvival({
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
      realWorldBufferPercent: 0,
    });
    const high = calculateSurvival({
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
      realWorldBufferPercent: 30,
    });
    expect(base.realWorldBufferPercent).toBe(15);
    expect(base.upiLeakage).toBe(3_600);
    expect(zero.upiLeakage).toBe(0);
    expect(high.upiLeakage).toBe(7_200);
    expect(base.plannedSurplus).toBe(zero.plannedSurplus);
    expect(base.realWorldSurplus).toBeGreaterThan(high.realWorldSurplus);
  });

  it("matches the spec golden vector when planned savings of ₹4,000 are included (AC-M5.3)", () => {
    const result = calculateSurvival({
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
      plannedSavings: 4_000,
      includePlannedSavings: true,
    });

    expect(result.plannedSurplus).toBe(4_000);
    expect(result.upiLeakage).toBe(3_600);
    expect(result.realWorldSurplus).toBe(400);
    expect(result.shockBuffer).toBe(5_000);
    expect(result.shockSurplus).toBe(-4_600);
    expect(result.shockBounceRisk).toBe(true);

    expect(formatSurvivalCopy(result.plannedSurplus).fullText).toBe("₹4,000 left");
    expect(formatSurvivalCopy(result.realWorldSurplus).fullText).toBe("₹400 left");
    expect(formatSurvivalCopy(result.shockSurplus).fullText).toBe("-₹4,600 (Shortfall)");
    expect(SHOCK_CIBIL_WARNING).toContain("simulated shortfall, not a missed payment");
    expect(SHOCK_CIBIL_WARNING).toContain("could bounce");
    expect(buildShockWarning(result.shockSurplus)).toBe(SHOCK_CIBIL_WARNING);
  });

  it("never describes a surviving shock month as an actual bounce (M5 certainty fix)", () => {
    const comfortable = calculateSurvival({
      salary: 80_000,
      expenses: 10_000,
      existingEmis: 1_000,
      newEmi: 2_000,
    });
    expect(comfortable.shockSurplus).toBeGreaterThan(0);
    expect(buildShockWarning(comfortable.shockSurplus)).toBe(SHOCK_BUFFER_NOTE);
    expect(buildShockWarning(comfortable.shockSurplus)).not.toContain("will bounce");
    expect(SHOCK_CIBIL_WARNING).not.toContain("will bounce");
  });

  it("supports the 10%-pay-drop shock mode alongside the ₹5,000 emergency default (AC-M5.3)", () => {
    const payDrop = calculateSurvival({
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
      plannedSavings: 4_000,
      includePlannedSavings: true,
      shockMode: "pay_drop_10",
    });

    expect(payDrop.shockBuffer).toBe(4_000);
    expect(payDrop.plannedSurplus).toBe(4_000);
    expect(payDrop.realWorldSurplus).toBe(400);
    expect(payDrop.shockSurplus).toBe(-3_600);
  });

  it("switches FOIR zones and status-pill copy at exactly 40% and 50% (AC-M5.2)", () => {
    expect(classifyFoirZone(20)).toBe("safe");
    expect(classifyFoirZone(39.9)).toBe("safe");
    expect(classifyFoirZone(40)).toBe("caution");
    expect(classifyFoirZone(45)).toBe("caution");
    expect(classifyFoirZone(50)).toBe("caution");
    expect(classifyFoirZone(50.1)).toBe("danger");
    expect(classifyFoirZone(55)).toBe("danger");
    expect(classifyFoirZone(null)).toBe("danger");
    expect(formatFoirStatusLabel(null)).toBe(
      "Danger Zone (income missing — High EMI Bounce Risk)",
    );

    expect(formatFoirStatusLabel(20)).toBe("Safe Zone (20% of take-home pay)");
    expect(formatFoirStatusLabel(39.9)).toBe("Safe Zone (39.9% of take-home pay)");
    expect(formatFoirStatusLabel(40)).toBe("Tight Buffer (40% of take-home pay)");
    expect(formatFoirStatusLabel(45)).toBe("Tight Buffer (45% of take-home pay)");
    expect(formatFoirStatusLabel(50)).toBe("Tight Buffer (50% of take-home pay)");
    expect(formatFoirStatusLabel(50.1)).toBe(
      "Danger Zone (50.1% of take-home pay — High EMI Bounce Risk)",
    );
    expect(formatFoirStatusLabel(55)).toBe(
      "Danger Zone (55% of take-home pay — High EMI Bounce Risk)",
    );
  });

  it("updates all three survival cards for income change (-20%…+20%) and unexpected expense presets (AC-M5.4)", () => {
    expect(EXPENSE_PRESETS.map((p) => p.label)).toEqual([
      "Bike Repair ₹3k",
      "Medical ₹5k",
      "Festival ₹8k",
    ]);

    const stressed = calculateSurvival({
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
      plannedSavings: 4_000,
      includePlannedSavings: false,
      incomeChangePercent: -10, // -₹4,000 -> effectiveSalary 36,000
      unexpectedExpense: 3_000, // Bike Repair ₹3k
    });

    expect(stressed.effectiveSalary).toBe(36_000);
    expect(stressed.salaryDelta).toBe(-4_000);
    expect(stressed.plannedSurplus).toBe(1_000); // 36,000 - 32,000 - 3,000
    expect(stressed.realWorldSurplus).toBe(-2_600); // 1,000 - 3,600
    expect(stressed.shockSurplus).toBe(-7_600); // -2,600 - 5,000
  });

  it("detects positive-to-negative crossings for haptics and handles zero-salary boundaries (AC-M5.5)", () => {
    const positive = { plannedSurplus: 4_000, realWorldSurplus: 400, shockSurplus: -4_600 };
    const crossedReal = { plannedSurplus: 2_000, realWorldSurplus: -1_600, shockSurplus: -6_600 };
    const stillNegative = { plannedSurplus: 1_000, realWorldSurplus: -2_600, shockSurplus: -7_600 };

    expect(didCrossPositiveToNegative(positive, crossedReal)).toBe(true);
    expect(didCrossPositiveToNegative(crossedReal, stillNegative)).toBe(false);
    expect(didCrossPositiveToNegative(crossedReal, positive)).toBe(false);

    const zeroSalary = calculateSurvival({
      salary: 0,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
    });
    // FOIR divides by take-home pay: at zero income it is undefined, never 100%.
    expect(zeroSalary.incomeMissing).toBe(true);
    expect(zeroSalary.foir).toBeNull();
    expect(zeroSalary.foirZone).toBe("danger");
    expect(zeroSalary.foirStatusLabel).toBe(
      "Danger Zone (income missing — High EMI Bounce Risk)",
    );
    expect(Number.isFinite(zeroSalary.plannedSurplus)).toBe(true);
    expect(Number.isFinite(zeroSalary.shockSurplus)).toBe(true);

    expect(stepAmount(40_000, -1_000)).toBe(39_000);
    expect(stepAmount(500, -1_000)).toBe(0);
    expect(stepAmount(40_000, 1_000)).toBe(41_000);
  });

  it("keeps savings out of EMIs and FOIR in every toggle state (AC-M5.1 / AC-M5.2)", () => {
    const base = {
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
      plannedSavings: 4_000,
    };
    const off = calculateSurvival(base);
    const on = calculateSurvival({ ...base, includePlannedSavings: true });

    expect(off.totalEmis).toBe(8_000);
    expect(on.totalEmis).toBe(8_000);
    expect(off.foir).toBeCloseTo(20, 5);
    expect(on.foir).toBeCloseTo(20, 5);
    expect(off.plannedSurplus - on.plannedSurplus).toBe(4_000);
    expect(off.savingsApplied).toBe(0);
    expect(on.savingsApplied).toBe(4_000);
  });

  it("clamps and applies stress-slider extremes deterministically (AC-M5.4)", () => {
    const base = {
      salary: 40_000,
      expenses: 24_000,
      existingEmis: 3_000,
      newEmi: 5_000,
    };
    const lower = calculateSurvival({ ...base, incomeChangePercent: -20, unexpectedExpense: 15_000 });
    const upper = calculateSurvival({ ...base, incomeChangePercent: 20, unexpectedExpense: 0 });
    const overClamped = calculateSurvival({
      ...base,
      incomeChangePercent: 90,
      unexpectedExpense: 99_999,
    });

    expect(lower.effectiveSalary).toBe(32_000);
    expect(lower.salaryDelta).toBe(-8_000);
    expect(lower.unexpectedExpense).toBe(15_000);
    expect(lower.plannedSurplus).toBe(-15_000); // 32,000 − (24,000 + 8,000 + 15,000)
    expect(lower.realWorldSurplus).toBe(-18_600); // −15,000 − 15% of 24,000
    expect(lower.shockSurplus).toBe(-23_600);
    expect(upper.effectiveSalary).toBe(48_000);
    expect(upper.plannedSurplus).toBe(16_000);
    expect(overClamped.effectiveSalary).toBe(48_000); // +20% ceiling applied
    expect(overClamped.unexpectedExpense).toBe(15_000);
  });
});
