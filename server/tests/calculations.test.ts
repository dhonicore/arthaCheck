import { describe, expect, it } from 'vitest';
import { ValidationError } from '../src/errors';
import {
  currentSurplus,
  emiBurden,
  summarizeBudget,
  surplusAfterLoan,
  type BudgetFacts,
} from '../src/services/calculations';

describe('household budget calculations', () => {
  it('computes the normal case exactly', () => {
    const facts: BudgetFacts = {
      monthlyIncome: 60000,
      plannedSavings: 10000,
      expenses: [
        { amount: 18000, isExistingEmi: false },
        { amount: 9000, isExistingEmi: false },
        { amount: 2000, isExistingEmi: false },
      ],
    };
    expect(currentSurplus(facts)).toBe(21000);
    expect(surplusAfterLoan(facts, 12000)).toBe(9000);
    expect(emiBurden(facts, 12000)).toBe(20);
  });

  it('matches the Day 5 M1 demo household exactly', () => {
    const facts: BudgetFacts = {
      monthlyIncome: 40000,
      plannedSavings: 4000,
      expenses: [
        { amount: 24000, isExistingEmi: false }, // essentials other than the EMI
        { amount: 3000, isExistingEmi: true },
      ],
    };
    const totals = summarizeBudget(facts);
    expect(totals.essentialExpenses).toBe(27000);
    expect(totals.existingEmis).toBe(3000);
    expect(currentSurplus(facts)).toBe(9000);
  });

  it('handles zero income without dividing by zero', () => {
    const facts: BudgetFacts = {
      monthlyIncome: 0,
      plannedSavings: 2000,
      expenses: [{ amount: 3000, isExistingEmi: false }],
    };
    expect(currentSurplus(facts)).toBe(-5000);
    expect(() => emiBurden(facts, 1000)).toThrow(ValidationError);
    expect(() => emiBurden(facts, 1000)).toThrow(/greater than zero/);
  });

  it('works with no expenses', () => {
    const facts: BudgetFacts = { monthlyIncome: 40000, plannedSavings: 5000, expenses: [] };
    expect(currentSurplus(facts)).toBe(35000);
    expect(surplusAfterLoan(facts, 8000)).toBe(27000);
    expect(emiBurden(facts, 8000)).toBe(20);
  });

  it('reports a negative surplus and a negative surplus after loan', () => {
    const facts: BudgetFacts = {
      monthlyIncome: 30000,
      plannedSavings: 8000,
      expenses: [{ amount: 25000, isExistingEmi: false }],
    };
    expect(currentSurplus(facts)).toBe(-3000);
    expect(surplusAfterLoan(facts, 5000)).toBe(-8000);
  });

  it('rounds EMI burden to two decimal places', () => {
    const facts: BudgetFacts = {
      monthlyIncome: 30000,
      plannedSavings: 0,
      expenses: [{ amount: 4500, isExistingEmi: true }],
    };
    expect(emiBurden(facts, 1000)).toBe(18.33);
    expect(
      emiBurden({ monthlyIncome: 30000, plannedSavings: 0, expenses: [] }, 1000),
    ).toBe(3.33);
  });

  it('counts an existing EMI exactly once', () => {
    const facts: BudgetFacts = {
      monthlyIncome: 50000,
      plannedSavings: 5000,
      expenses: [
        { amount: 15000, isExistingEmi: false },
        { amount: 8000, isExistingEmi: false },
        { amount: 4000, isExistingEmi: true },
      ],
    };
    const totals = summarizeBudget(facts);
    expect(totals.essentialExpenses).toBe(27000);
    expect(totals.existingEmis).toBe(4000);
    expect(currentSurplus(facts)).toBe(18000);
    expect(surplusAfterLoan(facts, 10000)).toBe(8000);
    expect(emiBurden(facts, 10000)).toBe(28);
  });

  it('adds multiple existing EMIs once each to the burden', () => {
    const facts: BudgetFacts = {
      monthlyIncome: 50000,
      plannedSavings: 5000,
      expenses: [
        { amount: 10000, isExistingEmi: false },
        { amount: 4000, isExistingEmi: true },
        { amount: 2000, isExistingEmi: true },
      ],
    };
    expect(summarizeBudget(facts).existingEmis).toBe(6000);
    expect(currentSurplus(facts)).toBe(29000);
    expect(emiBurden(facts, 9000)).toBe(30);
  });

  it('rejects text, fractional, negative and NaN money values', () => {
    expect(() =>
      currentSurplus({ monthlyIncome: 1000.5, plannedSavings: 0, expenses: [] }),
    ).toThrow(ValidationError);
    expect(() =>
      currentSurplus({
        monthlyIncome: '1000' as unknown as number,
        plannedSavings: 0,
        expenses: [],
      }),
    ).toThrow(ValidationError);
    expect(() =>
      currentSurplus({
        monthlyIncome: 1000,
        plannedSavings: 0,
        expenses: [{ amount: -5, isExistingEmi: false }],
      }),
    ).toThrow(ValidationError);
    expect(() => surplusAfterLoan({ monthlyIncome: 1000, plannedSavings: 0, expenses: [] }, NaN)).toThrow(
      ValidationError,
    );
  });
});
