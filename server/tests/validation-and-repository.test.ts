import { describe, expect, it } from 'vitest';
import { createDatabase } from '../src/db';
import * as repo from '../src/db/repository';
import { ValidationError } from '../src/errors';
import {
  EXPENSE_CATEGORIES,
  parseBudgetInput,
  parseExpenseInput,
} from '../src/services/validation';

describe('input validation', () => {
  it('accepts every documented expense category', () => {
    for (const category of EXPENSE_CATEGORIES) {
      expect(parseExpenseInput({ category, amount: 100, isExistingEmi: false }).category).toBe(
        category,
      );
    }
  });

  it('rejects unknown categories, text money and negative amounts', () => {
    expect(() => parseExpenseInput({ category: 'gambling', amount: 100 })).toThrow(ValidationError);
    expect(() => parseExpenseInput({ category: 'food', amount: '100' })).toThrow(ValidationError);
    expect(() => parseExpenseInput({ category: 'food', amount: -1 })).toThrow(ValidationError);
    expect(() => parseBudgetInput({ monthlyIncome: 0, plannedSavings: NaN })).toThrow(
      ValidationError,
    );
  });

  it('defaults isExistingEmi to false when omitted', () => {
    expect(parseExpenseInput({ category: 'rent', amount: 5000 }).isExistingEmi).toBe(false);
  });
});

describe('budget repository', () => {
  it('creates, reads and updates a profile', () => {
    const db = createDatabase(':memory:');
    const created = repo.createProfile(db, { monthlyIncome: 50000, plannedSavings: 5000 });
    expect(created.monthlyIncome).toBe(50000);
    expect(repo.getLatestProfile(db)?.id).toBe(created.id);
    const updated = repo.updateProfile(db, created.id, { monthlyIncome: 60000, plannedSavings: 0 });
    expect(updated?.monthlyIncome).toBe(60000);
    expect(repo.updateProfile(db, 999, { monthlyIncome: 1, plannedSavings: 0 })).toBeUndefined();
    db.close();
  });

  it('adds, edits and deletes a categorized expense', () => {
    const db = createDatabase(':memory:');
    const profile = repo.createProfile(db, { monthlyIncome: 30000, plannedSavings: 0 });
    const expense = repo.createExpense(db, profile.id, {
      category: 'rent',
      amount: 10000,
      isExistingEmi: false,
    });
    expect(repo.listExpenses(db, profile.id)).toHaveLength(1);
    const edited = repo.updateExpense(db, expense.id, {
      category: 'other',
      amount: 9000,
      isExistingEmi: true,
    });
    expect(edited).toMatchObject({ category: 'other', amount: 9000, isExistingEmi: true });
    expect(repo.deleteExpense(db, expense.id)).toBe(true);
    expect(repo.listExpenses(db, profile.id)).toHaveLength(0);
    expect(repo.deleteExpense(db, expense.id)).toBe(false);
    db.close();
  });
});
