import { mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const testRoot = resolve('/tmp', `opencode/arthacheck-day12-${process.pid}`);
process.env.DATABASE_PATH = resolve(testRoot, 'test.db');

const { createApp } = await import('../src/app');

let server: Server;
let baseUrl: string;

beforeAll(() => {
  rmSync(testRoot, { recursive: true, force: true });
  mkdirSync(testRoot, { recursive: true });
  server = createApp().listen(0);
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('No test port assigned');
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(() => {
  server.close();
  rmSync(testRoot, { recursive: true, force: true });
});

describe('GET /api/schemes/results', () => {
  it('is read-only and never claims a match from unverified rules', async () => {
    expect((await fetch(`${baseUrl}/api/schemes/results`)).status).toBe(404);

    await fetch(`${baseUrl}/api/schemes/profile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ occupation: 'street_vendor', bankAccount: 'yes', ageBand: '18-40' }),
    });

    const first = await fetch(`${baseUrl}/api/schemes/results`);
    expect(first.status).toBe(200);
    const body = (await first.json()) as {
      catalogueVersion: string;
      results: Array<{
        schemeId: string;
        status: string;
        sourceUrl: string;
        officialOnlyChecks: string[];
        verificationStatus: string;
        explanation: string;
        statusLabel: string;
        tone: string;
        why: string[];
        unverifiedNotice: string | null;
        lastReviewed: string;
      }>;
    };
    expect(body.results).toHaveLength(15);
    const byId = new Map(body.results.map((result) => [result.schemeId, result]));
    expect(byId.get('pmsby')?.status).toBe('possible_match');
    expect(byId.get('pmjjby')?.status).toBe('possible_match');
    expect(byId.get('pmsvanidhi')?.status).toBe('possible_match');
    expect(byId.get('pmjdy')?.status).toBe('not_matched');
    expect(byId.get('eshram')?.status).toBe('not_matched');
    expect(byId.get('pmsby')?.statusLabel).toContain('pointer, not a decision');

    const unverified = body.results.filter((result) => result.verificationStatus === 'unverified');
    expect(unverified).toHaveLength(10);
    expect(unverified.every((result) => result.status === 'information_only')).toBe(true);
    expect(unverified.every((result) => result.statusLabel === 'Information only')).toBe(true);
    expect(unverified.every((result) => result.tone === 'neutral')).toBe(true);
    expect(unverified.every((result) => (result.unverifiedNotice ?? '').includes('not verified'))).toBe(true);
    expect(body.results.every((result) => result.sourceUrl.startsWith('https://'))).toBe(true);
    expect(body.results.every((result) => result.officialOnlyChecks.length > 0)).toBe(true);
    expect(body.results.every((result) => Array.isArray(result.why))).toBe(true);
    expect(body.results.every((result) => /^\d{4}-\d{2}-\d{2}$/.test(result.lastReviewed))).toBe(true);

    const second = await fetch(`${baseUrl}/api/schemes/results`);
    expect(await second.json()).toEqual(body);
    expect(JSON.stringify(body)).not.toContain('eligible');
  });
});
