import {
  currentSurplus,
  emiBurden,
  type BudgetFacts,
  summarizeBudget,
  surplusAfterLoan,
  surplusSignal,
} from './calculations';
import { assertNonNegativeInteger } from './validation';

export const IMPACT_FORMULAS = {
  currentSurplus: 'monthlyIncome − essentialExpenses − plannedSavings',
  surplusAfterLoan: 'currentSurplus − newEmi',
  emiBurden: '(existingEmis + newEmi) ÷ monthlyIncome × 100',
} as const;

export type LoanImpact = {
  inputs: {
    monthlyIncome: number;
    essentialExpenses: number;
    existingEmis: number;
    plannedSavings: number;
    newEmi: number;
  };
  formulas: typeof IMPACT_FORMULAS;
  currentSurplus: number;
  surplusAfterLoan: number;
  /** null when monthly income is zero: a percentage would be undefined. */
  emiBurden: number | null;
  signal: { kind: 'deficit' | 'informational'; shortfall: number };
};

/** Combines budget facts with one user-confirmed EMI. Existing EMIs are included once. */
export function calculateLoanImpact(facts: BudgetFacts, rawNewEmi: number): LoanImpact {
  const newEmi = assertNonNegativeInteger(rawNewEmi, 'newEmi');
  const totals = summarizeBudget(facts);
  const current = currentSurplus(facts);
  const after = surplusAfterLoan(facts, newEmi);

  return {
    inputs: {
      monthlyIncome: totals.monthlyIncome,
      essentialExpenses: totals.essentialExpenses,
      existingEmis: totals.existingEmis,
      plannedSavings: totals.plannedSavings,
      newEmi,
    },
    formulas: IMPACT_FORMULAS,
    currentSurplus: current,
    surplusAfterLoan: after,
    emiBurden: totals.monthlyIncome > 0 ? emiBurden(facts, newEmi) : null,
    signal: surplusSignal(after),
  };
}
