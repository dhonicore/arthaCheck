import { mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { KFS_TEXT_B } from './kfsFixtures';
import { makeTextPdf } from './pdfFixtures';

const testRoot = resolve('/tmp', `opencode/arthacheck-day9-${process.pid}`);
process.env.DATABASE_PATH = resolve(testRoot, 'test.db');
process.env.UPLOAD_DIR = resolve(testRoot, 'uploads');

const { createApp } = await import('../src/app');

type Impact = {
  documentId: number;
  budgetId: number;
  inputs: {
    monthlyIncome: number;
    essentialExpenses: number;
    existingEmis: number;
    plannedSavings: number;
    newEmi: number;
  };
  formulas: Record<string, string>;
  currentSurplus: number;
  surplusAfterLoan: number;
  emiBurden: number | null;
  signal: { kind: string; shortfall: number };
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

async function createBudget(monthlyIncome: number, plannedSavings: number) {
  const response = await fetch(`${baseUrl}/api/budget`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ monthlyIncome, plannedSavings }),
  });
  return (await response.json()) as { id: number };
}

async function addExpense(
  profileId: number,
  category: string,
  amount: number,
  isExistingEmi: boolean,
) {
  return fetch(`${baseUrl}/api/budget/${profileId}/expenses`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ category, amount, isExistingEmi }),
  });
}

async function uploadPdf(text: string, name = 'kfs.pdf') {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(makeTextPdf(text))], { type: 'application/pdf' }), name);
  const response = await fetch(`${baseUrl}/api/documents`, { method: 'POST', body: form });
  return (await response.json()) as { id: number };
}

async function confirmEmi(documentId: number, value: number) {
  return fetch(`${baseUrl}/api/documents/${documentId}/candidates/emi`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ value }),
  });
}

function getImpact(documentId: number) {
  return fetch(`${baseUrl}/api/impact/${documentId}`);
}

describe('Day 9 EMI impact', () => {
  it('returns a clear error when no budget exists', async () => {
    const document = await uploadPdf(KFS_TEXT_B);
    await confirmEmi(document.id, 1000);
    const response = await getImpact(document.id);
    expect(response.status).toBe(404);
    expect(((await response.json()) as { error: string }).error).toMatch(/budget/i);
  });

  it('matches the ₹40,000 demo budget exactly with a ₹5,000 confirmed EMI', async () => {
    const budget = await createBudget(40000, 4000);
    expect((await addExpense(budget.id, 'rent', 15000, false)).status).toBe(201);
    expect((await addExpense(budget.id, 'food', 9000, false)).status).toBe(201);
    expect((await addExpense(budget.id, 'existing_emi', 3000, true)).status).toBe(201);

    const document = await uploadPdf(KFS_TEXT_B);
    expect((await confirmEmi(document.id, 5000)).status).toBe(200);

    const response = await getImpact(document.id);
    expect(response.status).toBe(200);
    const impact = (await response.json()) as Impact;
    expect(impact.inputs).toEqual({
      monthlyIncome: 40000,
      essentialExpenses: 27000,
      existingEmis: 3000,
      plannedSavings: 4000,
      newEmi: 5000,
    });
    expect(impact.currentSurplus).toBe(9000);
    expect(impact.surplusAfterLoan).toBe(4000);
    expect(impact.emiBurden).toBe(20);
    expect(impact.signal).toEqual({ kind: 'informational', shortfall: 0 });
    expect(impact.formulas.currentSurplus).toContain('monthlyIncome');
    expect(impact.formulas.surplusAfterLoan).toContain('newEmi');
    expect(impact.formulas.emiBurden).toContain('existingEmis');
  });

  it('reports a deficit with the shortfall when surplus after loan is negative', async () => {
    const budget = await createBudget(20000, 4000);
    await addExpense(budget.id, 'rent', 18000, false);
    const document = await uploadPdf(KFS_TEXT_B);
    await confirmEmi(document.id, 3000);

    const response = await getImpact(document.id);
    const impact = (await response.json()) as Impact;
    expect(impact.currentSurplus).toBe(-2000);
    expect(impact.surplusAfterLoan).toBe(-5000);
    expect(impact.emiBurden).toBe(15);
    expect(impact.signal).toEqual({ kind: 'deficit', shortfall: 5000 });
  });

  it('handles zero income without returning a percentage', async () => {
    const budget = await createBudget(0, 0);
    const document = await uploadPdf(KFS_TEXT_B);
    await confirmEmi(document.id, 1000);

    const response = await getImpact(document.id);
    const impact = (await response.json()) as Impact;
    expect(impact.budgetId).toBe(budget.id);
    expect(impact.currentSurplus).toBe(0);
    expect(impact.surplusAfterLoan).toBe(-1000);
    expect(impact.emiBurden).toBeNull();
    expect(impact.signal).toEqual({ kind: 'deficit', shortfall: 1000 });
  });

  it('rejects an unconfirmed or missing EMI', async () => {
    const budget = await createBudget(40000, 4000);
    await addExpense(budget.id, 'rent', 15000, false);

    const extractedOnly = await uploadPdf(KFS_TEXT_B);
    const unconfirmed = await getImpact(extractedOnly.id);
    expect(unconfirmed.status).toBe(400);
    expect(((await unconfirmed.json()) as { error: string }).error).toMatch(/user-confirmed EMI/);

    const noText = await uploadPdf('', 'blank.pdf');
    const missing = await getImpact(noText.id);
    expect(missing.status).toBe(400);
    expect(((await missing.json()) as { error: string }).error).toMatch(/user-confirmed EMI/);
  });
});
