import { mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { KFS_FIELDS } from '../src/services/kfsParser';
import { KFS_TEXT_B } from './kfsFixtures';
import { makeTextPdf } from './pdfFixtures';

const testRoot = resolve('/tmp', `opencode/arthacheck-day7-${process.pid}`);
process.env.DATABASE_PATH = resolve(testRoot, 'test.db');
process.env.UPLOAD_DIR = resolve(testRoot, 'uploads');

const { createApp } = await import('../src/app');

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

describe('GET /api/documents/:id/candidates', () => {
  it('returns parsed candidates with snippets and confidence, then cascades on delete', async () => {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(makeTextPdf(KFS_TEXT_B))], { type: 'application/pdf' }),
      'kfs.pdf',
    );
    const upload = await fetch(`${baseUrl}/api/documents`, { method: 'POST', body: form });
    expect(upload.status).toBe(201);
    const uploaded = (await upload.json()) as { id: number };
    expect(uploaded.id).toBeGreaterThan(0);

    const response = await fetch(`${baseUrl}/api/documents/${uploaded.id}/candidates`);
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      documentId: number;
      candidates: Array<{
        field: string;
        value: string | number | boolean | null;
        sourceSnippet: string | null;
        confidence: string | null;
      }>;
    };
    expect(data.documentId).toBe(uploaded.id);
    expect(data.candidates.map((candidate) => candidate.field)).toEqual([...KFS_FIELDS]);

    const byField = new Map(data.candidates.map((candidate) => [candidate.field, candidate]));
    expect(byField.get('principal')?.value).toBe(75000);
    expect(byField.get('interestRate')?.value).toBe(10.5);
    expect(byField.get('apr')?.value).toBe(11.25);
    expect(byField.get('tenure')?.value).toBe(2);
    expect(byField.get('emi')?.value).toBe(3470);
    for (const candidate of data.candidates) {
      expect(candidate.sourceSnippet).toBeTruthy();
      expect(['high', 'medium', 'low']).toContain(candidate.confidence);
    }

    const deleted = await fetch(`${baseUrl}/api/documents/${uploaded.id}`, { method: 'DELETE' });
    expect(deleted.status).toBe(204);
    const afterDelete = await fetch(`${baseUrl}/api/documents/${uploaded.id}/candidates`);
    expect(afterDelete.status).toBe(404);
  });

  it('returns null candidates for a document with no selectable text', async () => {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(makeTextPdf(''))], { type: 'application/pdf' }),
      'blank.pdf',
    );
    const upload = await fetch(`${baseUrl}/api/documents`, { method: 'POST', body: form });
    const uploaded = (await upload.json()) as { id: number };

    const response = await fetch(`${baseUrl}/api/documents/${uploaded.id}/candidates`);
    const data = (await response.json()) as {
      candidates: Array<{ value: unknown; sourceSnippet: unknown; confidence: unknown }>;
    };
    expect(data.candidates).toHaveLength(KFS_FIELDS.length);
    for (const candidate of data.candidates) {
      expect(candidate.value).toBeNull();
      expect(candidate.sourceSnippet).toBeNull();
      expect(candidate.confidence).toBeNull();
    }
  });
});
