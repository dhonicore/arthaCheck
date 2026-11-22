import { randomUUID } from 'node:crypto';
import { existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { getDb } from '../db';
import {
  createLoanDocument,
  createLoanField,
  deleteLoanDocument,
  getLoanDocument,
  getLoanField,
  listLoanFields,
  saveLoanField,
  type LoanField,
} from '../db/repository';
import { NotFoundError, ValidationError } from '../errors';
import {
  FIELD_KIND,
  KFS_FIELDS,
  parseKfsText,
  type CandidateValue,
  type Confidence,
  type KfsField,
  type ReviewCandidate,
} from '../services/kfsParser';
import { validateFieldName, validateFieldValue } from '../services/kfsReview';
import { extractPdfText, NO_TEXT_MESSAGE } from '../services/pdfText';
import { validatePdfUpload, type UploadedFile } from '../services/pdfValidation';
import { ensureUploadDir, MAX_PDF_BYTES, resolveStoredPath } from '../services/storage';
import { parseId, requireObject } from '../services/validation';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES, files: 1 },
});

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

function asyncHandler(handler: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    handler(req, res, next).catch(next);
  };
}

function candidateFromStored(field: KfsField, stored: LoanField | undefined): ReviewCandidate {
  if (!stored) {
    return {
      field,
      value: null,
      unit: null,
      sourceSnippet: null,
      confidence: null,
      note: null,
      provenance: null,
    };
  }
  let value: CandidateValue = null;
  switch (FIELD_KIND[field]) {
    case 'text':
      value = stored.value;
      break;
    case 'money':
    case 'percent':
    case 'tenure': {
      const parsed = Number(stored.value);
      value = Number.isFinite(parsed) ? parsed : null;
      break;
    }
    case 'boolean':
      value = stored.value === 'true';
      break;
  }
  return {
    field,
    value,
    unit: stored.unit,
    sourceSnippet: stored.sourceSnippet,
    confidence: stored.confidence as Confidence | null,
    note: null,
    provenance: stored.provenance === 'user_edited' ? 'user_edited' : 'extracted',
  };
}

export const documentsRouter = express.Router();

documentsRouter.post(
  '/',
  upload.single('file'),
  asyncHandler(async (req: Request, res: Response) => {
    const file = validatePdfUpload(req.file as UploadedFile | undefined);
    const storedName = `${randomUUID()}.pdf`;
    const destination = join(ensureUploadDir(), storedName);
    writeFileSync(destination, file.buffer, { flag: 'wx' });

    let text: string;
    try {
      text = await extractPdfText(new Uint8Array(file.buffer));
    } catch {
      try {
        unlinkSync(destination);
      } catch {
        // Best effort cleanup; the document contents are never logged.
      }
      throw new ValidationError(
        'This PDF could not be read. Check that it is not damaged or password-protected.',
      );
    }

    const hasText = text.length > 0;
    const db = getDb();
    const document = createLoanDocument(db, {
      originalName: basename(file.originalname).slice(0, 255),
      filePath: storedName,
      textExtractedAt: new Date().toISOString(),
    });

    if (hasText) {
      for (const candidate of Object.values(parseKfsText(text))) {
        if (candidate.value === null) continue;
        createLoanField(db, {
          documentId: document.id,
          fieldName: candidate.field,
          value: String(candidate.value),
          unit: candidate.unit,
          provenance: 'extracted',
          sourceSnippet: candidate.sourceSnippet,
          confidence: candidate.confidence,
        });
      }
    }

    res.status(201).json({
      id: document.id,
      originalName: document.originalName,
      uploadedAt: document.uploadedAt,
      textExtractedAt: document.textExtractedAt,
      hasText,
      message: hasText ? 'Selectable text extracted' : NO_TEXT_MESSAGE,
    });
  }),
);

documentsRouter.get('/:id/candidates', (req: Request, res: Response) => {
  const id = parseId(req.params.id, 'document id');
  const db = getDb();
  if (!getLoanDocument(db, id)) {
    throw new NotFoundError(`Uploaded document ${id} was not found`);
  }
  const stored = new Map(listLoanFields(db, id).map((field) => [field.fieldName, field]));
  res.json({
    documentId: id,
    candidates: KFS_FIELDS.map((field) => candidateFromStored(field, stored.get(field))),
  });
});

documentsRouter.put('/:id/candidates/:field', (req: Request, res: Response) => {
  const id = parseId(req.params.id, 'document id');
  const field = validateFieldName(req.params.field);
  const db = getDb();
  if (!getLoanDocument(db, id)) {
    throw new NotFoundError(`Uploaded document ${id} was not found`);
  }

  const body = requireObject(req.body);
  const validated = validateFieldValue(field, body.value, body.unit);
  const existing = getLoanField(db, id, field);
  const saved = saveLoanField(db, {
    documentId: id,
    fieldName: field,
    value: validated.value,
    unit: validated.unit,
    provenance: 'user_edited',
    sourceSnippet: existing?.sourceSnippet ?? null,
    confidence: existing?.confidence ?? 'low',
  });

  res.json(candidateFromStored(field, saved));
});

documentsRouter.delete('/:id', (req: Request, res: Response) => {
  const id = parseId(req.params.id, 'document id');
  const db = getDb();
  const document = getLoanDocument(db, id);
  if (!document) throw new NotFoundError(`Uploaded document ${id} was not found`);

  const filePath = resolveStoredPath(document.filePath);
  if (existsSync(filePath)) unlinkSync(filePath);
  deleteLoanDocument(db, id);
  res.status(204).end();
});
