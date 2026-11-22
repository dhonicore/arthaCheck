import { Router, type Request, type Response } from 'express';
import { getDb } from '../db';
import { deleteAllLocalData } from '../services/privacy';
import { getUploadDir } from '../services/storage';

export const privacyRouter = Router();

privacyRouter.delete('/data', (_req: Request, res: Response) => {
  res.json(deleteAllLocalData(getDb(), getUploadDir()));
});
