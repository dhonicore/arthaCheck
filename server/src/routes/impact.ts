import { Router, type Request, type Response } from 'express';
import { getDb } from '../db';
import {
  getLatestProfile,
  getLoanDocument,
  getLoanField,
  listExpenses,
} from '../db/repository';
import { NotFoundError, ValidationError } from '../errors';
import { calculateLoanImpact } from '../services/loanImpact';
import { assertNonNegativeInteger, parseId } from '../services/validation';

export const impactRouter = Router();

/** Read-only: budget + one user-confirmed EMI. Nothing is stored or auto-confirmed. */
impactRouter.get('/:documentId', (req: Request, res: Response) => {
  const db = getDb();
  const documentId = parseId(req.params.documentId, 'document id');

  const document = getLoanDocument(db, documentId);
  if (!document) throw new NotFoundError(`Uploaded document ${documentId} was not found`);

  const profile = getLatestProfile(db);
  if (!profile) {
    throw new NotFoundError('No household budget has been saved yet; add one on the Budget screen');
  }

  const emiField = getLoanField(db, documentId, 'emi');
  if (!emiField || emiField.provenance !== 'user_edited') {
    throw new ValidationError(
      'No user-confirmed EMI is saved for this document. Confirm an EMI in KFS review first.',
    );
  }
  const newEmi = assertNonNegativeInteger(Number(emiField.value), 'confirmed EMI');

  const expenses = listExpenses(db, profile.id);
  const facts = {
    monthlyIncome: profile.monthlyIncome,
    plannedSavings: profile.plannedSavings,
    expenses: expenses.map(({ amount, isExistingEmi }) => ({ amount, isExistingEmi })),
  };

  res.json({
    documentId,
    budgetId: profile.id,
    ...calculateLoanImpact(facts, newEmi),
  });
});
