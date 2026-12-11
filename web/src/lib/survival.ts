import { formatINR } from "./math";

export type FoirZone = "safe" | "caution" | "danger";
export type ShockMode = "emergency_5000" | "pay_drop_10";

export const DEFAULT_SHOCK_EMERGENCY = 5_000;
export const DEFAULT_REAL_WORLD_BUFFER_PERCENT = 15;
/** @deprecated Use the editable `realWorldBufferPercent` input. */
export const UPI_LEAKAGE_RATE = DEFAULT_REAL_WORLD_BUFFER_PERCENT / 100;
export const PAY_DROP_SHOCK_RATE = 0.1;
export const STEPPER_STEP = 1_000;

export const SAVINGS_MICRO_NOTE =
  "Kept separate because you can pause savings in an emergency, but you cannot pause an EMI.";

/**
 * Conditional copy: a simulated negative surplus is a warning signal, not a
 * report of an actual missed payment or an actual CIBIL event. See the M5
 * build log for the specification conflict this resolves.
 */
export const SHOCK_CIBIL_WARNING =
  "This is a simulated shortfall, not a missed payment. If it happened in a real month, your EMI could bounce and your CIBIL score could be affected.";
export const SHOCK_BUFFER_NOTE =
  "This simulation still has a buffer in the shock month. A larger real-world expense could still put your EMI at risk.";

export function buildShockWarning(surplus: number): string {
  return surplus < 0 ? SHOCK_CIBIL_WARNING : SHOCK_BUFFER_NOTE;
}

export interface ExpensePreset {
  id: "bike" | "medical" | "festival";
  label: "Bike Repair ₹3k" | "Medical ₹5k" | "Festival ₹8k";
  amount: number;
}

export const EXPENSE_PRESETS: readonly ExpensePreset[] = [
  { id: "bike", label: "Bike Repair ₹3k", amount: 3_000 },
  { id: "medical", label: "Medical ₹5k", amount: 5_000 },
  { id: "festival", label: "Festival ₹8k", amount: 8_000 },
] as const;

export interface SurvivalInputs {
  salary: number;
  expenses: number;
  existingEmis: number;
  newEmi: number;
  plannedSavings?: number;
  includePlannedSavings?: boolean;
  incomeChangePercent?: number;
  unexpectedExpense?: number;
  shockMode?: ShockMode;
  /** Editable usual-month small-spend assumption, 0-50% of living bills. */
  realWorldBufferPercent?: number;
}

export interface SurvivalResult {
  baseSalary: number;
  effectiveSalary: number;
  salaryDelta: number;
  expenses: number;
  existingEmis: number;
  newEmi: number;
  totalEmis: number;
  plannedSavings: number;
  savingsApplied: number;
  includePlannedSavings: boolean;
  upiLeakage: number;
  realWorldBufferPercent: number;
  unexpectedExpense: number;
  shockMode: ShockMode;
  shockBuffer: number;
  /** True when effective take-home income is zero, so FOIR is undefined. */
  incomeMissing: boolean;
  /** Null when effective take-home pay is zero: the ratio is undefined. */
  foir: number | null;
  foirZone: FoirZone;
  foirStatusLabel: string;
  /** Take-home pay left after living bills and every EMI, before savings/shocks. */
  affordabilityAmount: number;
  plannedSurplus: number;
  realWorldSurplus: number;
  shockSurplus: number;
  hasNegativeSurplus: boolean;
  shockBounceRisk: boolean;
}

export const DEFAULT_SURVIVAL_INPUTS: Required<SurvivalInputs> = {
  salary: 40_000,
  expenses: 24_000,
  existingEmis: 3_000,
  newEmi: 5_000,
  plannedSavings: 4_000,
  includePlannedSavings: false,
  incomeChangePercent: 0,
  unexpectedExpense: 0,
  shockMode: "emergency_5000",
  realWorldBufferPercent: DEFAULT_REAL_WORLD_BUFFER_PERCENT,
};

function clampNonNegative(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

function clampSliderPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(20, Math.max(-20, Math.round(value)));
}

function clampUnexpectedExpense(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(15_000, Math.max(0, Math.round(value)));
}

function clampRealWorldBuffer(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_REAL_WORLD_BUFFER_PERCENT;
  return Math.min(50, Math.max(0, Math.round(value)));
}

export function formatFoirPercent(foir: number | null): string {
  if (foir === null || !Number.isFinite(foir) || foir <= 0) return "0";
  const rounded = Math.round(foir * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function classifyFoirZone(foir: number | null): FoirZone {
  if (foir === null) return "danger";
  if (foir < 40) return "safe";
  if (foir <= 50) return "caution";
  return "danger";
}

export function formatFoirStatusLabel(
  foir: number | null,
  zone: FoirZone = classifyFoirZone(foir),
): string {
  if (foir === null) return "Danger Zone (income missing — High EMI Bounce Risk)";
  const pct = formatFoirPercent(foir);
  if (zone === "safe") return `Safe Zone (${pct}% of take-home pay)`;
  if (zone === "caution") return `Tight Buffer (${pct}% of take-home pay)`;
  return `Danger Zone (${pct}% of take-home pay — High EMI Bounce Risk)`;
}

export function formatSignedINR(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded < 0) return `-${formatINR(Math.abs(rounded))}`;
  return formatINR(rounded);
}

export function formatSurvivalCopy(amount: number): {
  signedFigure: string;
  suffix: "left" | "(Shortfall)";
  fullText: string;
  isNegative: boolean;
} {
  const rounded = Math.round(amount);
  if (rounded < 0) {
    const signedFigure = `-${formatINR(Math.abs(rounded))}`;
    return {
      signedFigure,
      suffix: "(Shortfall)",
      fullText: `${signedFigure} (Shortfall)`,
      isNegative: true,
    };
  }
  const signedFigure = formatINR(rounded);
  return {
    signedFigure,
    suffix: "left",
    fullText: `${signedFigure} left`,
    isNegative: false,
  };
}

export function calculateSurvival(raw: SurvivalInputs): SurvivalResult {
  const baseSalary = clampNonNegative(raw.salary);
  const expenses = clampNonNegative(raw.expenses);
  const existingEmis = clampNonNegative(raw.existingEmis);
  const newEmi = clampNonNegative(raw.newEmi);
  const plannedSavings = clampNonNegative(raw.plannedSavings ?? DEFAULT_SURVIVAL_INPUTS.plannedSavings);
  const includePlannedSavings = Boolean(raw.includePlannedSavings ?? false);
  const incomeChangePercent = clampSliderPercent(raw.incomeChangePercent ?? 0);
  const unexpectedExpense = clampUnexpectedExpense(raw.unexpectedExpense ?? 0);
  const shockMode: ShockMode = raw.shockMode ?? "emergency_5000";
  const realWorldBufferPercent = clampRealWorldBuffer(
    raw.realWorldBufferPercent ?? DEFAULT_REAL_WORLD_BUFFER_PERCENT,
  );

  const effectiveSalary = Math.max(0, Math.round(baseSalary * (1 + incomeChangePercent / 100)));
  const salaryDelta = effectiveSalary - baseSalary;
  const totalEmis = existingEmis + newEmi;
  const savingsApplied = includePlannedSavings ? plannedSavings : 0;

  // FOIR divides by take-home pay. At zero income the ratio is undefined, not
  // 100%: render a neutral dash and a danger label instead of a fabricated %.
  const incomeMissing = effectiveSalary <= 0;
  const foir = incomeMissing ? null : (totalEmis / effectiveSalary) * 100;
  const foirZone = incomeMissing ? "danger" : classifyFoirZone(foir);
  const foirStatusLabel = formatFoirStatusLabel(foir, foirZone);

  // The usual-month buffer is a displayed, editable assumption, not a hidden
  // constant. 15% remains the default; the user can change it from 0-50%.
  const upiLeakage = Math.round((realWorldBufferPercent / 100) * expenses);
  const shockBuffer =
    shockMode === "pay_drop_10"
      ? Math.round(PAY_DROP_SHOCK_RATE * baseSalary)
      : DEFAULT_SHOCK_EMERGENCY;

  // Affordability amount = take-home pay left after living bills and every
  // EMI, before optional savings or simulated shocks.
  const affordabilityAmount = effectiveSalary - expenses - totalEmis;
  const plannedSurplus = affordabilityAmount - savingsApplied - unexpectedExpense;
  const realWorldSurplus = plannedSurplus - upiLeakage;
  const shockSurplus = realWorldSurplus - shockBuffer;

  return {
    baseSalary,
    effectiveSalary,
    salaryDelta,
    expenses,
    existingEmis,
    newEmi,
    totalEmis,
    plannedSavings,
    savingsApplied,
    includePlannedSavings,
    upiLeakage,
    realWorldBufferPercent,
    unexpectedExpense,
    shockMode,
    shockBuffer,
    incomeMissing,
    foir,
    foirZone,
    foirStatusLabel,
    affordabilityAmount,
    plannedSurplus,
    realWorldSurplus,
    shockSurplus,
    hasNegativeSurplus: plannedSurplus < 0 || realWorldSurplus < 0 || shockSurplus < 0,
    shockBounceRisk: shockSurplus < 0,
  };
}

export function stepAmount(current: number, delta: number): number {
  return Math.max(0, Math.round((Number.isFinite(current) ? current : 0) + delta));
}

export function didCrossPositiveToNegative(
  previous: Pick<SurvivalResult, "plannedSurplus" | "realWorldSurplus" | "shockSurplus">,
  next: Pick<SurvivalResult, "plannedSurplus" | "realWorldSurplus" | "shockSurplus">,
): boolean {
  return (
    (previous.plannedSurplus >= 0 && next.plannedSurplus < 0) ||
    (previous.realWorldSurplus >= 0 && next.realWorldSurplus < 0) ||
    (previous.shockSurplus >= 0 && next.shockSurplus < 0)
  );
}
