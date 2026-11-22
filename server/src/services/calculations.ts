import { ValidationError } from '../errors';
import { assertNonNegativeInteger } from './validation';

export type ExpenseContribution = Readonly<{
  amount: number;
  isExistingEmi: boolean;
}>;

export type BudgetFacts = Readonly<{
  monthlyIncome: number;
  plannedSavings: number;
  expenses: readonly ExpenseContribution[];
}>;

export type BudgetTotals = {
  monthlyIncome: number;
  /** Sum of every expense, including existing EMIs exactly once. */
  essentialExpenses: number;
  /** Subset of essentialExpenses that are existing EMIs. */
  existingEmis: number;
  plannedSavings: number;
};

/**
 * Derives all totals from one expense list so an existing EMI is never counted twice:
 * it is part of `essentialExpenses` and is also reported separately for the burden ratio.
 */
export function summarizeBudget(facts: BudgetFacts): BudgetTotals {
  const monthlyIncome = assertNonNegativeInteger(facts.monthlyIncome, 'monthlyIncome');
  const plannedSavings = assertNonNegativeInteger(facts.plannedSavings, 'plannedSavings');

  if (!Array.isArray(facts.expenses)) {
    throw new ValidationError('expenses must be an array');
  }

  let essentialExpenses = 0;
  let existingEmis = 0;

  facts.expenses.forEach((expense, index) => {
    if (typeof expense !== 'object' || expense === null) {
      throw new ValidationError(`expenses[${index}] must be an object`);
    }
    const amount = assertNonNegativeInteger(expense.amount, `expenses[${index}].amount`);
    if (typeof expense.isExistingEmi !== 'boolean') {
      throw new ValidationError(`expenses[${index}].isExistingEmi must be true or false`);
    }
    essentialExpenses += amount;
    if (expense.isExistingEmi) existingEmis += amount;
  });

  return { monthlyIncome, essentialExpenses, existingEmis, plannedSavings };
}

/** monthlyIncome - essentialExpenses (existing EMIs included once) - plannedSavings. */
export function currentSurplus(facts: BudgetFacts): number {
  const totals = summarizeBudget(facts);
  return totals.monthlyIncome - totals.essentialExpenses - totals.plannedSavings;
}

/** currentSurplus - newEmi. Existing EMIs are already inside currentSurplus. */
export function surplusAfterLoan(facts: BudgetFacts, newEmi: number): number {
  assertNonNegativeInteger(newEmi, 'newEmi');
  return currentSurplus(facts) - newEmi;
}

/** Plain-language budget signal, derived from the already-calculated surplus. */
export function surplusSignal(surplus: number): { kind: 'deficit' | 'informational'; shortfall: number } {
  return surplus < 0
    ? { kind: 'deficit', shortfall: -surplus }
    : { kind: 'informational', shortfall: 0 };
}

/** (existingEmis + newEmi) / monthlyIncome * 100, rounded to 2 decimal places. */
export function emiBurden(facts: BudgetFacts, newEmi: number): number {
  assertNonNegativeInteger(newEmi, 'newEmi');
  const totals = summarizeBudget(facts);
  if (totals.monthlyIncome === 0) {
    throw new ValidationError(
      'monthlyIncome must be greater than zero to compute EMI burden (percentage is undefined at zero income)',
    );
  }
  return Math.round(((totals.existingEmis + newEmi) / totals.monthlyIncome) * 10000) / 100;
}
