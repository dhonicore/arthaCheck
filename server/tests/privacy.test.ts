import { existsSync, mkdirSync, readdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeTextPdf } from './pdfFixtures';

const testRoot = resolve('/tmp', `opencode/arthacheck-day13-${process.pid}`);
const uploadDir = resolve(testRoot, 'uploads');
process.env.DATABASE_PATH = resolve(testRoot, 'test.db');
process.env.UPLOAD_DIR = uploadDir;

const { createApp } = await import('../src/app');
const { createDatabase, getDb } = await import('../src/db');
const { deleteAllLocalData } = await import('../src/services/privacy');

let server: Server;
let baseUrl: string;

function counts(db: ReturnType<typeof getDb>) {
  const count = (table: string) =>
    (db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c;
  return {
    profiles: count('profile'),
    expenses: count('expense'),
    loanDocuments: count('loan_document'),
    loanFields: count('loan_field'),
    schemeProfiles: count('scheme_profile'),
  };
}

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

describe('DELETE /api/privacy/data', () => {
  it('removes all records and uploads and is safe to repeat', async () => {
    const budget = await (await fetch(`${baseUrl}/api/budget`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ monthlyIncome: 40000, plannedSavings: 4000 }),
    })).json() as { id: number };
    await fetch(`${baseUrl}/api/budget/${budget.id}/expenses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ category: 'rent', amount: 15000, isExistingEmi: false }),
    });

    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(makeTextPdf('Lender: Demo. EMI: ₹1,000.'))], { type: 'application/pdf' }), 'kfs.pdf');
    const uploaded = await (await fetch(`${baseUrl}/api/documents`, { method: 'POST', body: form })).json() as { id: number };
    await fetch(`${baseUrl}/api/documents/${uploaded.id}/candidates/emi`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ value: 1000 }),
    });
    await fetch(`${baseUrl}/api/schemes/profile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ occupation: 'farmer' }),
    });

    expect(counts(getDb()).loanFields).toBeGreaterThan(0);
    expect(readdirSync(uploadDir)).toHaveLength(1);

    const response = await fetch(`${baseUrl}/api/privacy/data`, { method: 'DELETE' });
    expect(response.status).toBe(200);
    const summary = (await response.json()) as { profiles: number; loanDocuments: number; filesRemoved: number; fileFailures: string[] };
    expect(summary.profiles).toBe(1);
    expect(summary.loanDocuments).toBe(1);
    expect(summary.filesRemoved).toBeGreaterThan(0);
    expect(summary.fileFailures).toEqual([]);
    expect(counts(getDb())).toEqual({
      profiles: 0, expenses: 0, loanDocuments: 0, loanFields: 0, schemeProfiles: 0,
    });
    expect(readdirSync(uploadDir)).toHaveLength(0);

    const repeat = await fetch(`${baseUrl}/api/privacy/data`, { method: 'DELETE' });
    expect(repeat.status).toBe(200);
    const repeatSummary = (await repeat.json()) as Record<string, number>;
    expect(repeatSummary.profiles).toBe(0);
    expect(repeatSummary.expenses).toBe(0);
    expect(repeatSummary.loanDocuments).toBe(0);
    expect(repeatSummary.loanFields).toBe(0);
    expect(repeatSummary.schemeProfiles).toBe(0);
    expect(repeatSummary.filesRemoved).toBe(0);
  });
});

describe('deleteAllLocalData failure handling', () => {
  it('clears database rows and reports files it could not remove', () => {
    const root = resolve(testRoot, 'failure-case');
    const dir = resolve(root, 'uploads');
    mkdirSync(dir, { recursive: true });
    writeFileSync(resolve(dir, 'stuck.pdf'), Buffer.from('%PDF-1.4'));
    writeFileSync(resolve(dir, 'removable.pdf'), Buffer.from('%PDF-1.4'));

    const db = createDatabase(':memory:');
    db.prepare('INSERT INTO loan_document (original_name, file_path) VALUES (?, ?)').run('stuck.pdf', 'stuck.pdf');

    const failingUnlink = (path: string) => {
      if (path.endsWith('stuck.pdf')) {
        const error = new Error('permission denied') as NodeJS.ErrnoException;
        error.code = 'EACCES';
        throw error;
      }
      unlinkSync(path);
    };

    const first = deleteAllLocalData(db, dir, failingUnlink);
    expect(counts(db).loanDocuments).toBe(0);
    expect(first.fileFailures).toEqual(['stuck.pdf']);
    expect(first.filesRemoved).toBeGreaterThanOrEqual(1);
    expect(existsSync(resolve(dir, 'stuck.pdf'))).toBe(true);

    const second = deleteAllLocalData(db, dir);
    expect(second.fileFailures).toEqual([]);
    expect(existsSync(resolve(dir, 'stuck.pdf'))).toBe(false);
    expect(readdirSync(dir)).toHaveLength(0);
    db.close();
  });
});
