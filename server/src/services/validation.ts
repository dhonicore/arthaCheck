import { ValidationError } from '../errors';

/** Categories from the plan's household budget definition; EMI-ness is the separate flag. */
export const EXPENSE_CATEGORIES = [
  'rent',
  'food',
  'utilities',
  'transport',
  'medicines',
  'education',
  'existing_emi',
  'other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type ExpenseInput = {
  category: ExpenseCategory;
  amount: number;
  isExistingEmi: boolean;
};

export function requireObject(value: unknown, fieldName = 'body'): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ValidationError(`${fieldName} must be a JSON object`);
  }
  return value as Record<string, unknown>;
}

/** Money is a non-negative integer number of rupees: no strings, decimals, NaN, or negatives. */
export function assertNonNegativeInteger(value: unknown, fieldName: string): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < 0
  ) {
    throw new ValidationError(
      `${fieldName} must be a non-negative integer number of rupees (no text, decimals, NaN, or negatives)`,
    );
  }
  return value;
}

export function parseCategory(value: unknown): ExpenseCategory {
  if (typeof value !== 'string' || !EXPENSE_CATEGORIES.includes(value as ExpenseCategory)) {
    throw new ValidationError(
      `category must be one of: ${EXPENSE_CATEGORIES.join(', ')}`,
    );
  }
  return value as ExpenseCategory;
}

export function parseBoolean(value: unknown, fieldName: string): boolean {
  if (typeof value !== 'boolean') {
    throw new ValidationError(`${fieldName} must be true or false`);
  }
  return value;
}

export function parseId(value: unknown, fieldName = 'id'): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError(`${fieldName} must be a positive integer`);
  }
  return id;
}

export function parseBudgetInput(raw: unknown): { monthlyIncome: number; plannedSavings: number } {
  const body = requireObject(raw);
  return {
    monthlyIncome: assertNonNegativeInteger(body.monthlyIncome, 'monthlyIncome'),
    plannedSavings: assertNonNegativeInteger(body.plannedSavings, 'plannedSavings'),
  };
}

export function parseExpenseInput(raw: unknown): ExpenseInput {
  const body = requireObject(raw);
  return {
    category: parseCategory(body.category),
    amount: assertNonNegativeInteger(body.amount, 'amount'),
    isExistingEmi: parseBoolean(body.isExistingEmi ?? false, 'isExistingEmi'),
  };
}
