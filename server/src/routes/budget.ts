import { Router, type Request, type Response } from 'express';
import { getDb, type Db } from '../db';
import {
  createExpense,
  createProfile,
  deleteExpense,
  getExpense,
  getLatestProfile,
  getProfile,
  listExpenses,
  updateExpense,
  updateProfile,
  type BudgetProfile,
} from '../db/repository';
import { NotFoundError } from '../errors';
import { currentSurplus, summarizeBudget } from '../services/calculations';
import {
  parseBudgetInput,
  parseExpenseInput,
  parseId,
} from '../services/validation';

function requireProfile(db: Db, req: Request): BudgetProfile {
  const profile = getProfile(db, parseId(req.params.id, 'budget id'));
  if (!profile) throw new NotFoundError(`Budget profile ${req.params.id} was not found`);
  return profile;
}

function budgetView(db: Db, profile: BudgetProfile) {
  const expenses = listExpenses(db, profile.id);
  const facts = {
    monthlyIncome: profile.monthlyIncome,
    plannedSavings: profile.plannedSavings,
    expenses: expenses.map(({ amount, isExistingEmi }) => ({ amount, isExistingEmi })),
  };
  return {
    ...profile,
    expenses,
    totals: summarizeBudget(facts),
    currentSurplus: currentSurplus(facts),
  };
}

export const budgetRouter = Router();

budgetRouter.post('/', (req: Request, res: Response) => {
  const profile = createProfile(getDb(), parseBudgetInput(req.body));
  res.status(201).json(profile);
});

budgetRouter.get('/', (_req: Request, res: Response) => {
  const profile = getLatestProfile(getDb());
  if (!profile) {
    throw new NotFoundError('No budget profile has been created yet; use POST /api/budget');
  }
  res.json(budgetView(getDb(), profile));
});

budgetRouter.get('/:id', (req: Request, res: Response) => {
  const profile = requireProfile(getDb(), req);
  res.json(budgetView(getDb(), profile));
});

budgetRouter.put('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const profile = requireProfile(db, req);
  const updated = updateProfile(db, profile.id, parseBudgetInput(req.body));
  res.json(budgetView(db, updated as BudgetProfile));
});

budgetRouter.post('/:id/expenses', (req: Request, res: Response) => {
  const db = getDb();
  const profile = requireProfile(db, req);
  const expense = createExpense(db, profile.id, parseExpenseInput(req.body));
  res.status(201).json(expense);
});

export const expenseRouter = Router();

expenseRouter.put('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const id = parseId(req.params.id, 'expense id');
  if (!getExpense(db, id)) throw new NotFoundError(`Expense ${id} was not found`);
  res.json(updateExpense(db, id, parseExpenseInput(req.body)));
});

expenseRouter.delete('/:id', (req: Request, res: Response) => {
  const db = getDb();
  const id = parseId(req.params.id, 'expense id');
  if (!deleteExpense(db, id)) throw new NotFoundError(`Expense ${id} was not found`);
  res.status(204).end();
});
