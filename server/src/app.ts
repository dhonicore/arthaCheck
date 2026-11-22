import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { NotFoundError, ValidationError } from './errors';
import { budgetRouter, expenseRouter } from './routes/budget';
import { documentsRouter } from './routes/documents';
import { impactRouter } from './routes/impact';
import { schemesRouter } from './routes/schemes';
import { privacyRouter } from './routes/privacy';

export function healthHandler(_req: Request, res: Response): void {
  res.status(200).json({
    status: 'ok',
    service: 'arthacheck-api',
    time: new Date().toISOString(),
  });
}

export function createApp() {
  const app = express();
  app.use(express.json());
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.use('/api/budget', budgetRouter);
  app.use('/api/expenses', expenseRouter);
  app.use('/api/documents', documentsRouter);
  app.use('/api/impact', impactRouter);
  app.use('/api/schemes', schemesRouter);
  app.use('/api/privacy', privacyRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof ValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'PDF is too large; the limit is 5 MB' });
      } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        res.status(400).json({ error: "Upload one PDF in the 'file' field" });
      } else {
        res.status(400).json({ error: `Upload rejected: ${err.message}` });
      }
      return;
    }
    if (typeof err === 'object' && err !== null && err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Request body is not valid JSON' });
      return;
    }
    console.error('Unexpected API error:', err instanceof Error ? err.message : 'unknown error');
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
