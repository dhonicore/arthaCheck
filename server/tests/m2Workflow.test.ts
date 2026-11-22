import { existsSync, mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { KFS_TEXT_B } from './kfsFixtures';
import { makeTextPdf } from './pdfFixtures';

const testRoot = resolve('/tmp', `opencode/arthacheck-m2-${process.pid}`);
const uploadDir = resolve(testRoot, 'uploads');
process.env.DATABASE_PATH = resolve(testRoot, 'test.db');
process.env.UPLOAD_DIR = uploadDir;

const { createApp } = await import('../src/app');
const { getDb } = await import('../src/db');
const { getLoanDocument } = await import('../src/db/repository');
const { KFS_FIELDS } = await import('../src/services/kfsParser');

type Candidate = {
  field: string;
  value: string | number | boolean | null;
  unit: string | null;
  sourceSnippet: string | null;
  confidence: string | null;
  provenance: string | null;
};

type Impact = {
  inputs: {
    monthlyIncome: number;
    essentialExpenses: number;
    existingEmis: number;
    plannedSavings: number;
    newEmi: number;
  };
  currentSurplus: number;
  surplusAfterLoan: number;
  emiBurden: number | null;
  signal: { kind: string; shortfall: number };
};

let server: Server;
let baseUrl: string;

beforeAll(() => {
  rmSync(testRoot, { recursive: true, force: true });
  mkdirSync(uploadDir, { recursive: true });
  server = createApp().listen(0);
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('No test port assigned');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(() => {
  server.close();
  rmSync(testRoot, { recursive: true, force: true });
});

async function requestJson(path: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

async function upload(name: string, mime: string, bytes: Buffer) {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)], { type: mime }), name);
  return requestJson('/api/documents', { method: 'POST', body: form });
}

async function seedBudget() {
  const budget = await requestJson('/api/budget', jsonInit('POST', { monthlyIncome: 40000, plannedSavings: 4000 }));
  const id = (budget.body as { id: number }).id;
  for (const [category, amount, isExistingEmi] of [
    ['rent', 15000, false],
    ['food', 9000, false],
    ['existing_emi', 3000, true],
  ] as const) {
    await requestJson(`/api/budget/${id}/expenses`, jsonInit('POST', { category, amount, isExistingEmi }));
  }
  return id;
}

async function candidates(documentId: number) {
  const result = await requestJson(`/api/documents/${documentId}/candidates`);
  return result.body as { candidates: Candidate[] };
}

function impact(documentId: number) {
  return requestJson(`/api/impact/${documentId}`);
}

describe('M2 workflow (fictional data only)', () => {
  it('runs upload → 8 candidates → explicit EMI confirmation → persistence → impact → deletion', async () => {
    const budgetId = await seedBudget();
    expect(budgetId).toBeGreaterThan(0);

    const uploadResult = await upload('fictional-kfs.pdf', 'application/pdf', makeTextPdf(KFS_TEXT_B));
    expect(uploadResult.status).toBe(201);
    const uploaded = uploadResult.body as { id: number; hasText: boolean };
    expect(uploaded.hasText).toBe(true);

    const before = await candidates(uploaded.id);
    expect(before.candidates.map((c) => c.field)).toEqual([...KFS_FIELDS]);
    const extractedEmi = before.candidates.find((c) => c.field === 'emi') as Candidate;
    expect(extractedEmi.value).toBe(3470);
    expect(extractedEmi.provenance).toBe('extracted');
    expect(extractedEmi.sourceSnippet).toBeTruthy();
    expect(extractedEmi.confidence).toMatch(/high|medium|low/);
    for (const candidate of before.candidates) {
      if (candidate.value !== null) {
        expect(candidate.sourceSnippet).toBeTruthy();
        expect(candidate.confidence).toMatch(/high|medium|low/);
        expect(candidate.provenance).toBe('extracted');
      }
    }

    // Extracted values are never silently trusted for the impact calculation.
    expect((await impact(uploaded.id)).status).toBe(400);

    const confirmed = await requestJson(
      `/api/documents/${uploaded.id}/candidates/emi`,
      jsonInit('PUT', { value: 5000 }),
    );
    expect(confirmed.status).toBe(200);
    expect((confirmed.body as Candidate).provenance).toBe('user_edited');

    const afterRefresh = await candidates(uploaded.id);
    const persistedEmi = afterRefresh.candidates.find((c) => c.field === 'emi') as Candidate;
    expect(persistedEmi.value).toBe(5000);
    expect(persistedEmi.provenance).toBe('user_edited');
    expect(afterRefresh.candidates.find((c) => c.field === 'principal')?.provenance).toBe('extracted');

    const impactResult = await impact(uploaded.id);
    expect(impactResult.status).toBe(200);
    const result = impactResult.body as Impact;
    expect(result.inputs).toEqual({
      monthlyIncome: 40000,
      essentialExpenses: 27000,
      existingEmis: 3000,
      plannedSavings: 4000,
      newEmi: 5000,
    });
    expect(result.currentSurplus).toBe(9000);
    expect(result.surplusAfterLoan).toBe(4000);
    expect(result.emiBurden).toBe(20);
    expect(result.signal).toEqual({ kind: 'informational', shortfall: 0 });

    const storedPath = getLoanDocument(getDb(), uploaded.id)?.filePath as string;
    expect(existsSync(resolve(uploadDir, storedPath))).toBe(true);
    expect((await requestJson(`/api/documents/${uploaded.id}`, { method: 'DELETE' })).status).toBe(204);
    expect(existsSync(resolve(uploadDir, storedPath))).toBe(false);
    expect((await requestJson(`/api/documents/${uploaded.id}/candidates`)).status).toBe(404);
    expect((await impact(uploaded.id)).status).toBe(404);
  });

  it('rejects invalid PDFs before storing anything', async () => {
    const badSignature = await upload('fake.pdf', 'application/pdf', Buffer.from('not a pdf'));
    expect(badSignature.status).toBe(400);
    expect(((badSignature.body as { error: string }).error)).toMatch(/signature/);

    const wrongExtension = await upload('fake.txt', 'application/pdf', makeTextPdf(KFS_TEXT_B));
    expect(wrongExtension.status).toBe(400);

    const wrongMime = await upload('fake.pdf', 'text/plain', makeTextPdf(KFS_TEXT_B));
    expect(wrongMime.status).toBe(400);

    const oversized = await upload('big.pdf', 'application/pdf', Buffer.alloc(5 * 1024 * 1024 + 1));
    expect(oversized.status).toBe(413);
  });

  it('keeps missing fields null and refuses impact for a blank or EMI-less KFS', async () => {
    const blank = await upload('blank.pdf', 'application/pdf', makeTextPdf(''));
    expect(blank.status).toBe(201);
    const blankId = (blank.body as { id: number }).id;
    const blankCandidates = await candidates(blankId);
    expect(blankCandidates.candidates.every((c) => c.value === null)).toBe(true);
    expect((await impact(blankId)).status).toBe(400);

    const noEmi = await upload('no-emi.pdf', 'application/pdf', makeTextPdf('Lender: Demo Bank. Loan Amount: ₹1,00,000.'));
    const noEmiId = (noEmi.body as { id: number }).id;
    expect((await candidates(noEmiId)).candidates.find((c) => c.field === 'emi')?.value).toBeNull();
    expect((await impact(noEmiId)).status).toBe(400);
  });
});
