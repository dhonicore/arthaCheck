const INR = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const INR_2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export function formatINR(value: number): string {
  return `₹${INR.format(value)}`;
}

export function formatINRDecimal(value: number): string {
  return `₹${INR_2.format(value)}`;
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function parseINRInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

export function formatINRInput(value: number): string {
  if (!value && value !== 0) return "";
  return INR.format(value);
}

export interface LoanInputs {
  principal: number; // sanctioned / loan amount
  emi: number;
  tenure: number; // months
  deductions?: number; // upfront deductions (fees, insurance, etc.)
  foreclosurePenalty?: number; // rupees for display
}

export interface LoanResult {
  principal: number;
  deductions: number;
  netCash: number;
  totalPayback: number;
  totalInterestAndFees: number;
  trueApr: number | null; // annualised percentage, e.g. 21.8
  tenure: number;
  emi: number;
  foreclosurePenalty: number;
}

/**
 * Solve NetDisbursal = Σ EMI/(1+r)^t for the monthly rate r.
 * APR = r * 12.
 *
 * Shared deterministic IRR solver used across Rough Numbers and KFS Diff.
 */
export function solveTrueApr(inputs: LoanInputs): number | null {
  const { principal, emi, tenure, deductions = 0 } = inputs;
  const netCash = principal - deductions;

  if (netCash <= 0 || emi <= 0 || tenure <= 0) return null;
  if (emi * tenure <= netCash) return 0;

  let rate = 0.02; // 2% / month initial guess
  for (let i = 0; i < 60; i++) {
    const pow = Math.pow(1 + rate, -tenure);
    const annuity = (1 - pow) / rate;
    const f = emi * annuity - netCash;

    if (Math.abs(f) < 1e-6) break;

    const df =
      (-emi / (rate * rate)) * (1 - pow) +
      (emi / rate) * tenure * Math.pow(1 + rate, -tenure - 1);

    const next = rate - f / df;
    if (next <= 0) {
      rate = rate / 2;
      continue;
    }
    if (Math.abs(next - rate) < 1e-8) {
      rate = next;
      break;
    }
    rate = next;
  }

  const apr = rate * 12 * 100;
  return Number.isFinite(apr) && apr >= 0 ? apr : null;
}

export function calculateLoan(inputs: LoanInputs): LoanResult {
  const deductions = Math.max(0, inputs.deductions ?? 0);
  const netCash = Math.max(0, inputs.principal - deductions);
  const totalPayback = inputs.emi * inputs.tenure;
  const totalInterestAndFees = Math.max(0, totalPayback - netCash);
  const trueApr = solveTrueApr({ ...inputs, deductions });
  return {
    principal: inputs.principal,
    deductions,
    netCash,
    totalPayback,
    totalInterestAndFees,
    trueApr,
    tenure: inputs.tenure,
    emi: inputs.emi,
    foreclosurePenalty: inputs.foreclosurePenalty ?? 0,
  };
}

export function getAprSemanticColor(apr: number | null): string {
  if (apr === null) return "text-muted-ink";
  if (apr < 14) return "text-safe";
  if (apr <= 22) return "text-caution";
  return "text-danger";
}

export function formatTenure(months: number): string {
  return `${months} month${months === 1 ? "" : "s"}`;
}
