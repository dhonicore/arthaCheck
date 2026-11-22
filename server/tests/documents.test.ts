import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { makeTextPdf } from './pdfFixtures';

const testRoot = resolve('/tmp', `opencode/arthacheck-day6-${process.pid}`);
const uploadDir = resolve(testRoot, 'uploads');
process.env.DATABASE_PATH = resolve(testRoot, 'test.db');
process.env.UPLOAD_DIR = uploadDir;

const { createApp } = await import('../src/app');
const { getDb } = await import('../src/db');
const { getLoanDocument } = await import('../src/db/repository');
const { extractPdfText, NO_TEXT_MESSAGE } = await import('../src/services/pdfText');

type UploadResponse = {
  id?: number;
  hasText?: boolean;
  message?: string;
  error?: string;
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

async function postPdf(name: string, mime: string, bytes: Buffer) {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(bytes)], { type: mime }), name);
  const response = await fetch(`${baseUrl}/api/documents`, { method: 'POST', body: form });
  const body = (await response.json().catch(() => null)) as UploadResponse | null;
  return { status: response.status, body };
}

const samplePdf = makeTextPdf('Loan Amount 100000 rupees');

describe('Day 6 local PDF intake', () => {
  it('extracts selectable text from a real PDF and stores it with a random filename', async () => {
    expect(await extractPdfText(new Uint8Array(samplePdf))).toContain('Loan Amount 100000');

    const before = readdirSync(uploadDir).length;
    const result = await postPdf('kfs.pdf', 'application/pdf', samplePdf);
    expect(result.status).toBe(201);
    expect(result.body?.hasText).toBe(true);
    expect(result.body?.message).toBe('Selectable text extracted');
    expect(readdirSync(uploadDir)).toHaveLength(before + 1);

    const record = getLoanDocument(getDb(), result.body?.id as number);
    expect(record?.originalName).toBe('kfs.pdf');
    expect(record?.filePath).toMatch(/^[0-9a-f-]+\.pdf$/);
    expect(existsSync(resolve(uploadDir, record?.filePath as string))).toBe(true);
  });

  it('rejects a file whose signature is not a PDF', async () => {
    const before = readdirSync(uploadDir).length;
    const result = await postPdf('fake.pdf', 'application/pdf', Buffer.from('not a real pdf'));
    expect(result.status).toBe(400);
    expect(result.body?.error).toMatch(/signature/);
    expect(readdirSync(uploadDir)).toHaveLength(before);
  });

  it('rejects an oversized upload before writing it', async () => {
    const before = readdirSync(uploadDir).length;
    const result = await postPdf('big.pdf', 'application/pdf', Buffer.alloc(5 * 1024 * 1024 + 1));
    expect(result.status).toBe(413);
    expect(result.body?.error).toMatch(/too large/);
    expect(readdirSync(uploadDir)).toHaveLength(before);
  });

  it('rejects a wrong extension and a wrong MIME type', async () => {
    expect((await postPdf('kfs.txt', 'application/pdf', samplePdf)).status).toBe(400);
    expect((await postPdf('kfs.pdf', 'text/plain', samplePdf)).status).toBe(400);
  });

  it('returns an understandable message for a PDF with no selectable text', async () => {
    const emptyPdf = makeTextPdf('');
    expect(await extractPdfText(new Uint8Array(emptyPdf))).toBe('');

    const result = await postPdf('image-only.pdf', 'application/pdf', emptyPdf);
    expect(result.status).toBe(201);
    expect(result.body?.hasText).toBe(false);
    expect(result.body?.message).toBe(NO_TEXT_MESSAGE);
  });

  it('deletes the file and its database record, and reports a missing document', async () => {
    const uploaded = await postPdf('to-delete.pdf', 'application/pdf', samplePdf);
    const id = uploaded.body?.id as number;
    const record = getLoanDocument(getDb(), id);
    const storedPath = resolve(uploadDir, record?.filePath as string);
    expect(existsSync(storedPath)).toBe(true);

    const deleted = await fetch(`${baseUrl}/api/documents/${id}`, { method: 'DELETE' });
    expect(deleted.status).toBe(204);
    expect(existsSync(storedPath)).toBe(false);
    expect(getLoanDocument(getDb(), id)).toBeUndefined();

    const again = await fetch(`${baseUrl}/api/documents/${id}`, { method: 'DELETE' });
    expect(again.status).toBe(404);
  });

  it('does not print document contents to the console', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await postPdf('quiet.pdf', 'application/pdf', samplePdf);
      const printed = [...log.mock.calls, ...error.mock.calls].flat().map(String).join(' ');
      expect(printed).not.toContain('Loan Amount');
    } finally {
      log.mockRestore();
      error.mockRestore();
    }
  });

  it('leaves the existing budget API working', async () => {
    const response = await fetch(`${baseUrl}/api/budget`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ monthlyIncome: 40000, plannedSavings: 4000 }),
    });
    expect(response.status).toBe(201);
  });
});
