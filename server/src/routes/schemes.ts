import { Router, type Request, type Response } from 'express';
import { getDb } from '../db';
import { createSchemeProfile, getLatestSchemeProfile } from '../db/repository';
import { NotFoundError } from '../errors';
import { loadCatalogue } from '../services/catalogue';
import { matchCatalogue } from '../services/matcher';
import { toResultView } from '../services/matchView';
import { validateSchemeAnswers } from '../services/schemeProfile';

export const schemesRouter = Router();

/** Read-only catalogue metadata. No matching or recommendations are performed. */
schemesRouter.get('/catalogue', (_req: Request, res: Response) => {
  res.json(loadCatalogue());
});

/** Read-only screening results; nothing is stored. */
schemesRouter.get('/results', (_req: Request, res: Response) => {
  const profile = getLatestSchemeProfile(getDb());
  if (!profile) throw new NotFoundError('No scheme profile has been saved yet');
  const catalogue = loadCatalogue();
  res.json({
    catalogueVersion: catalogue.catalogueVersion,
    reviewDate: catalogue.reviewDate,
    results: matchCatalogue(catalogue, profile.answers).map(toResultView),
  });
});

schemesRouter.post('/profile', (req: Request, res: Response) => {
  const answers = validateSchemeAnswers(req.body);
  res.status(201).json(createSchemeProfile(getDb(), answers));
});

schemesRouter.get('/profile', (_req: Request, res: Response) => {
  const profile = getLatestSchemeProfile(getDb());
  if (!profile) throw new NotFoundError('No scheme profile has been saved yet');
  res.json(profile);
});
