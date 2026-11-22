import { mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { KFS_TEXT_B } from './kfsFixtures';
import { makeTextPdf } from './pdfFixtures';

const testRoot = resolve('/tmp', `opencode/arthacheck-day8-${process.pid}`);
process.env.DATABASE_PATH = resolve(testRoot, 'test.db');
process.env.UPLOAD_DIR = resolve(testRoot, 'uploads');

const { createApp } = await import('../src/app');

type ReviewCandidate = {
  field: string;
  value: string | number | boolean | null;
  unit: string | null;
  sourceSnippet: string | null;
  confidence: string | null;
  provenance: string | null;
};

let server: Server;
let baseUrl: string;

beforeAll(() => {
  rmSync(testRoot, { recursive: true, force: true });
  mkdirSync(resolve(testRoot, 'uploads'), { recursive: true });
  server = createApp().listen(0);
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('No test port assigned');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(() => {
  server.close();
  rmSync(testRoot, { recursive: true, force: true });
});

async function uploadPdf(text: string, name = 'kfs.pdf') {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(makeTextPdf(text))], { type: 'application/pdf' }), name);
  const response = await fetch(`${baseUrl}/api/documents`, { method: 'POST', body: form });
  return (await response.json()) as { id: number; hasText: boolean };
}

async function readCandidates(id: number) {
  const response = await fetch(`${baseUrl}/api/documents/${id}/candidates`);
  return (await response.json()) as { candidates: ReviewCandidate[] };
}

function save(id: number, field: string, body: unknown) {
  return fetch(`${baseUrl}/api/documents/${id}/candidates/${field}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Day 8 KFS review and save', () => {
  it('never auto-confirms extracted values, then persists an explicit EMI correction', async () => {
    const uploaded = await uploadPdf(KFS_TEXT_B);
    const before = await readCandidates(uploaded.id);
    expect(before.candidates.filter((c) => c.provenance === 'user_edited')).toHaveLength(0);
    const extractedEmi = before.candidates.find((c) => c.field === 'emi') as ReviewCandidate;
    expect(extractedEmi.value).toBe(3470);
    expect(extractedEmi.provenance).toBe('extracted');
    expect(extractedEmi.sourceSnippet).toBeTruthy();

    const saved = await save(uploaded.id, 'emi', { value: 4000 });
    expect(saved.status).toBe(200);
    const savedBody = (await saved.json()) as ReviewCandidate;
    expect(savedBody.value).toBe(4000);
    expect(savedBody.provenance).toBe('user_edited');
    expect(savedBody.sourceSnippet).toBe(extractedEmi.sourceSnippet);

    const after = await readCandidates(uploaded.id);
    const persisted = after.candidates.find((c) => c.field === 'emi') as ReviewCandidate;
    expect(persisted.value).toBe(4000);
    expect(persisted.provenance).toBe('user_edited');
    const untouched = after.candidates.find((c) => c.field === 'principal') as ReviewCandidate;
    expect(untouched.provenance).toBe('extracted');
    expect(untouched.value).toBe(75000);
  });

  it('allows manual entry for a PDF with no selectable text and keeps provenance', async () => {
    const uploaded = await uploadPdf('', 'blank.pdf');
    expect(uploaded.hasText).toBe(false);
    const before = await readCandidates(uploaded.id);
    const blankLender = before.candidates.find((c) => c.field === 'lender') as ReviewCandidate;
    expect(blankLender.value).toBeNull();
    expect(blankLender.provenance).toBeNull();

    const saved = await save(uploaded.id, 'lender', { value: 'Manually Entered Bank' });
    expect(saved.status).toBe(200);
    const body = (await saved.json()) as ReviewCandidate;
    expect(body.value).toBe('Manually Entered Bank');
    expect(body.provenance).toBe('user_edited');
    expect(body.sourceSnippet).toBeNull();

    const after = await readCandidates(uploaded.id);
    const persisted = after.candidates.find((c) => c.field === 'lender') as ReviewCandidate;
    expect(persisted.value).toBe('Manually Entered Bank');
  });

  it('rejects invalid values and unknown fields with 400', async () => {
    const uploaded = await uploadPdf(KFS_TEXT_B);
    const cases: Array<[string, unknown]> = [
      ['emi', { value: -1 }],
      ['emi', { value: 12.5 }],
      ['emi', { value: '4000' }],
      ['apr', { value: 120 }],
      ['tenure', { value: 12, unit: 'days' }],
      ['lender', { value: '   ' }],
      ['notAField', { value: 1 }],
    ];
    for (const [field, body] of cases) {
      const response = await save(uploaded.id, field, body);
      expect(response.status, `${field} with ${JSON.stringify(body)}`).toBe(400);
      const error = (await response.json()) as { error: string };
      expect(error.error).toBeTruthy();
    }
    const unchanged = await readCandidates(uploaded.id);
    expect(unchanged.candidates.find((c) => c.field === 'emi')?.value).toBe(3470);
  });

  it('accepts valid edits for every field kind', async () => {
    const uploaded = await uploadPdf(KFS_TEXT_B);
    const edits: Array<[string, unknown]> = [
      ['lender', { value: 'Corrected Lender' }],
      ['principal', { value: 80000 }],
      ['interestRate', { value: 9.75 }],
      ['apr', { value: 10.25 }],
      ['tenure', { value: 3, unit: 'years' }],
      ['emi', { value: 3600 }],
      ['processingFee', { value: 1200 }],
      ['hasRepaymentSchedule', { value: false }],
    ];
    for (const [field, body] of edits) {
      const response = await save(uploaded.id, field, body);
      expect(response.status, field).toBe(200);
      const candidate = (await response.json()) as ReviewCandidate;
      expect(candidate.provenance).toBe('user_edited');
    }
    const after = await readCandidates(uploaded.id);
    expect(after.candidates.every((candidate) => candidate.provenance === 'user_edited')).toBe(true);
    expect(after.candidates.find((c) => c.field === 'tenure')?.value).toBe(3);
    expect(after.candidates.find((c) => c.field === 'tenure')?.unit).toBe('years');
    expect(after.candidates.find((c) => c.field === 'hasRepaymentSchedule')?.value).toBe(false);
  });

  it('keeps the budget API working', async () => {
    const response = await fetch(`${baseUrl}/api/budget`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ monthlyIncome: 40000, plannedSavings: 4000 }),
    });
    expect(response.status).toBe(201);
  });
});
