import { mkdirSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const testRoot = resolve('/tmp', `opencode/arthacheck-day11-${process.pid}`);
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

function post(body: unknown) {
  return fetch(`${baseUrl}/api/schemes/profile`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('scheme profile questionnaire API', () => {
  it('serves catalogue metadata without any matching result', async () => {
    const response = await fetch(`${baseUrl}/api/schemes/catalogue`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { schemes: unknown[]; profileFields: Record<string, unknown> };
    expect(body.schemes).toHaveLength(15);
    expect(Object.keys(body.profileFields).length).toBeGreaterThan(0);
    expect(JSON.stringify(body)).not.toContain('possibleMatch');
  });

  it('returns 404 before a profile exists, then persists optional answers', async () => {
    expect((await fetch(`${baseUrl}/api/schemes/profile`)).status).toBe(404);

    const saved = await post({ state: 'Karnataka', ageBand: '18-40', bankAccount: 'unsure' });
    expect(saved.status).toBe(201);
    const savedBody = (await saved.json()) as { answers: Record<string, string> };
    expect(savedBody.answers).toEqual({ state: 'Karnataka', ageBand: '18-40', bankAccount: 'unsure' });

    const reloaded = await fetch(`${baseUrl}/api/schemes/profile`);
    const reloadedBody = (await reloaded.json()) as { answers: Record<string, string> };
    expect(reloadedBody.answers).toEqual(savedBody.answers);
  });

  it('skips blank answers and allows an entirely empty profile', async () => {
    const saved = await post({ state: '', ageBand: '', gender: null });
    expect(saved.status).toBe(201);
    const body = (await saved.json()) as { answers: Record<string, string> };
    expect(body.answers).toEqual({});
  });

  it('rejects disallowed, sensitive, and invalid option values', async () => {
    const forbidden = await post({ aadhaarLinked: 'yes' });
    expect(forbidden.status).toBe(400);
    expect(((await forbidden.json()) as { error: string }).error).toMatch(/disallowed/);

    const accountNumber = await post({ accountNumber: '123456' });
    expect(accountNumber.status).toBe(400);

    const badOption = await post({ ageBand: 'over100' });
    expect(badOption.status).toBe(400);

    const badType = await post({ ageBand: 25 });
    expect(badType.status).toBe(400);
  });
});
