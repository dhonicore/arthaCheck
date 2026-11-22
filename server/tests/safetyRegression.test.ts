import { mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  buildExpenseSnapshot,
  clearConfirmedFields,
  confirmedFieldsKey,
  EXPENSE_CATEGORIES,
  KFS_FIELD_NAMES,
  loadConfirmedFields,
  provenanceLabel,
  provenanceView,
  resolveSaveKind,
  saveConfirmedFields,
  snapshotLabel,
  UNDO_WINDOW_MS,
  type ConfirmedStore,
} from '../../client/src/lib/reviewSafety';
import { KFS_TEXT_B } from './kfsFixtures';
import { makeTextPdf } from './pdfFixtures';

const testRoot = resolve('/tmp', `opencode/arthacheck-safety-${process.pid}`);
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

type BudgetView = {
  id: number;
  expenses: Array<{ id: number; category: string; amount: number; isExistingEmi: boolean }>;
  totals: { essentialExpenses: number };
  currentSurplus: number;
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

function makeStore(initial: Record<string, string> = {}): ConfirmedStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

describe('safety helpers (pure)', () => {
  it('keeps the undo window at eight seconds', () => {
    expect(UNDO_WINDOW_MS).toBe(8000);
  });

  it('mirrors the API value lists so labels never drift from the app', () => {
    // These literals duplicate client/src/lib/api.ts on purpose; if api.ts
    // changes, this test fails loudly instead of silently diverging.
    expect([...EXPENSE_CATEGORIES]).toEqual([
      'rent', 'food', 'utilities', 'transport', 'medicines', 'education', 'existing_emi', 'other',
    ]);
    expect([...KFS_FIELD_NAMES]).toEqual([
      'lender', 'principal', 'interestRate', 'apr', 'tenure', 'emi', 'processingFee', 'hasRepaymentSchedule',
    ]);
  });

  it('builds restorable snapshots and human labels', () => {
    const snapshot = buildExpenseSnapshot({
      profileId: 7,
      category: 'rent',
      amount: 15000,
      isExistingEmi: false,
    });
    expect(snapshot).toEqual({ profileId: 7, category: 'rent', amount: 15000, isExistingEmi: false });
    expect(snapshotLabel(snapshot)).toBe('rent ₹15,000');
    // Unknown categories fall back to "other" rather than leaking raw input.
    expect(buildExpenseSnapshot({ profileId: 1, category: 'yacht', amount: 5, isExistingEmi: false }).category).toBe('other');
  });

  it('maps provenance plus confirmation state to user-facing views', () => {
    expect(provenanceView(null, false)).toBe('missing');
    expect(provenanceView('extracted', false)).toBe('from-document');
    expect(provenanceView('extracted', true)).toBe('from-document');
    expect(provenanceView('user_edited', true)).toBe('confirmed');
    expect(provenanceView('user_edited', false)).toBe('edited');
    expect(provenanceLabel('missing')).toBe('Not entered');
    expect(provenanceLabel('from-document')).toBe('From your document — not yet checked');
    expect(provenanceLabel('edited')).toBe('Edited by you');
    expect(provenanceLabel('confirmed')).toBe('Confirmed — matches your document');
  });

  it('distinguishes explicit confirmation from edits', () => {
    // Saving the extracted value unchanged is a confirmation.
    expect(
      resolveSaveKind({ candidateValue: 3470, candidateUnit: 'INR', draftValue: '3470', draftUnit: 'INR' }),
    ).toBe('confirmed');
    expect(
      resolveSaveKind({ candidateValue: 3470, candidateUnit: 'INR', draftValue: '4000', draftUnit: 'INR' }),
    ).toBe('edited');
    // Manual entry (no candidate) is always an edit, never a confirmation.
    expect(
      resolveSaveKind({ candidateValue: null, candidateUnit: null, draftValue: '5000', draftUnit: 'months' }),
    ).toBe('edited');
    // Booleans compare as written.
    expect(
      resolveSaveKind({ candidateValue: true, candidateUnit: null, draftValue: 'true', draftUnit: 'months' }),
    ).toBe('confirmed');
    expect(
      resolveSaveKind({ candidateValue: true, candidateUnit: null, draftValue: 'false', draftUnit: 'months' }),
    ).toBe('edited');
    // Text ignores surrounding whitespace.
    expect(
      resolveSaveKind({ candidateValue: 'Demo Bank', candidateUnit: null, draftValue: '  Demo Bank ', draftUnit: 'months' }),
    ).toBe('confirmed');
    // Tenure requires the same unit.
    expect(
      resolveSaveKind({ candidateValue: 2, candidateUnit: 'years', draftValue: '2', draftUnit: 'years' }),
    ).toBe('confirmed');
    expect(
      resolveSaveKind({ candidateValue: 2, candidateUnit: 'years', draftValue: '2', draftUnit: 'months' }),
    ).toBe('edited');
    expect(
      resolveSaveKind({ candidateValue: 11.25, candidateUnit: '% p.a.', draftValue: '11.25', draftUnit: '% p.a.' }),
    ).toBe('confirmed');
  });

  it('round-trips confirmed fields per document and ignores junk', () => {
    const store = makeStore();
    expect(loadConfirmedFields(store, 9)).toEqual([]);
    saveConfirmedFields(store, 9, ['emi', 'apr']);
    expect(loadConfirmedFields(store, 9)).toEqual(['emi', 'apr']);
    // Other documents are unaffected.
    expect(loadConfirmedFields(store, 10)).toEqual([]);
    expect(store.data.get(confirmedFieldsKey(9))).toBeDefined();
    clearConfirmedFields(store, 9);
    expect(loadConfirmedFields(store, 9)).toEqual([]);

    const junk = makeStore({ [confirmedFieldsKey(3)]: JSON.stringify(['emi', 'not-a-field', 42, null]) });
    expect(loadConfirmedFields(junk, 3)).toEqual(['emi']);
    const broken = makeStore({ [confirmedFieldsKey(4)]: '{nope' });
    expect(loadConfirmedFields(broken, 4)).toEqual([]);
  });
});

describe('expense delete and undo (API contract the UI relies on)', () => {
  async function createProfile() {
    const response = await fetch(`${baseUrl}/api/budget`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ monthlyIncome: 40000, plannedSavings: 4000 }),
    });
    expect(response.status).toBe(201);
    return (await response.json()) as { id: number };
  }

  async function addExpense(profileId: number, category: string, amount: number, isExistingEmi: boolean) {
    const response = await fetch(`${baseUrl}/api/budget/${profileId}/expenses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ category, amount, isExistingEmi }),
    });
    expect(response.status).toBe(201);
    return (await response.json()) as { id: number; category: string; amount: number; isExistingEmi: boolean };
  }

  async function readBudget(id: number) {
    const response = await fetch(`${baseUrl}/api/budget/${id}`);
    expect(response.status).toBe(200);
    return (await response.json()) as BudgetView;
  }

  it('deletes an expense, then restores the exact values through the undo snapshot', async () => {
    const profile = await createProfile();
    const created = await addExpense(profile.id, 'rent', 15000, false);
    const before = await readBudget(profile.id);
    expect(before.currentSurplus).toBe(21000);

    // The UI snapshots the expense BEFORE deleting so Undo can restore it.
    const snapshot = buildExpenseSnapshot({
      profileId: profile.id,
      category: created.category,
      amount: created.amount,
      isExistingEmi: created.isExistingEmi,
    });

    const deleted = await fetch(`${baseUrl}/api/expenses/${created.id}`, { method: 'DELETE' });
    expect(deleted.status).toBe(204);
    const afterDelete = await readBudget(profile.id);
    expect(afterDelete.expenses.find((expense) => expense.id === created.id)).toBeUndefined();
    expect(afterDelete.currentSurplus).toBe(36000);

    // Undo path: re-create from the snapshot with the existing add endpoint.
    const restored = await addExpense(snapshot.profileId, snapshot.category, snapshot.amount, snapshot.isExistingEmi);
    expect(restored.category).toBe('rent');
    expect(restored.amount).toBe(15000);
    expect(restored.isExistingEmi).toBe(false);
    const afterRestore = await readBudget(profile.id);
    expect(afterRestore.currentSurplus).toBe(before.currentSurplus);
    expect(afterRestore.totals.essentialExpenses).toBe(before.totals.essentialExpenses);

    // Deleting the same id again is a 404, so a double-click cannot silently succeed twice.
    const repeat = await fetch(`${baseUrl}/api/expenses/${created.id}`, { method: 'DELETE' });
    expect(repeat.status).toBe(404);
  });

  it('rejects invalid restores instead of corrupting the budget', async () => {
    const profile = await createProfile();
    const bad = await fetch(`${baseUrl}/api/budget/${profile.id}/expenses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ category: 'rent', amount: -5, isExistingEmi: false }),
    });
    expect(bad.status).toBe(400);
    const after = await readBudget(profile.id);
    expect(after.expenses).toHaveLength(0);
  });
});

describe('KFS confirm, edit, and permanence (API contract the UI relies on)', () => {
  async function uploadPdf() {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(makeTextPdf(KFS_TEXT_B))], { type: 'application/pdf' }), 'kfs.pdf');
    const response = await fetch(`${baseUrl}/api/documents`, { method: 'POST', body: form });
    expect(response.status).toBe(201);
    return (await response.json()) as { id: number };
  }

  async function candidates(id: number) {
    const response = await fetch(`${baseUrl}/api/documents/${id}/candidates`);
    expect(response.status).toBe(200);
    return ((await response.json()) as { candidates: ReviewCandidate[] }).candidates;
  }

  it('keeps extracted snippets while marking explicit saves as user-edited', async () => {
    const uploaded = await uploadPdf();
    const initial = await candidates(uploaded.id);
    const emi = initial.find((candidate) => candidate.field === 'emi');
    expect(emi?.value).toBe(3470);
    expect(emi?.provenance).toBe('extracted');
    expect(emi?.sourceSnippet).toBeTruthy();

    // Saving the extracted value unchanged (explicit confirmation) keeps the snippet.
    const confirmed = await fetch(`${baseUrl}/api/documents/${uploaded.id}/candidates/emi`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ value: 3470 }),
    });
    expect(confirmed.status).toBe(200);
    const confirmedBody = (await confirmed.json()) as ReviewCandidate;
    expect(confirmedBody.provenance).toBe('user_edited');
    expect(confirmedBody.sourceSnippet).toBe(emi?.sourceSnippet);

    // Saving a different value is recorded the same way by the backend;
    // the edited-vs-confirmed distinction lives in the client.
    const edited = await fetch(`${baseUrl}/api/documents/${uploaded.id}/candidates/emi`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ value: 5000 }),
    });
    expect(edited.status).toBe(200);
    const after = await candidates(uploaded.id);
    expect(after.find((candidate) => candidate.field === 'emi')?.value).toBe(5000);
    expect(after.find((candidate) => candidate.field === 'principal')?.provenance).toBe('extracted');
  });

  it('deletes documents permanently, which is why removal needs confirmation and has no undo', async () => {
    const uploaded = await uploadPdf();
    const first = await fetch(`${baseUrl}/api/documents/${uploaded.id}`, { method: 'DELETE' });
    expect(first.status).toBe(204);
    const fieldsGone = await fetch(`${baseUrl}/api/documents/${uploaded.id}/candidates`);
    expect(fieldsGone.status).toBe(404);
    const second = await fetch(`${baseUrl}/api/documents/${uploaded.id}`, { method: 'DELETE' });
    expect(second.status).toBe(404);
  });
});
