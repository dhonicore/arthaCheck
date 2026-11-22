import { describe, expect, it } from 'vitest';
import { loadCatalogue } from '../src/services/catalogue';
import { matchScheme } from '../src/services/matcher';
import { toResultView } from '../src/services/matchView';
import { VERIFIED_CATALOGUE } from './matcherFixtures';

function fixtureView(id: string, facts: Record<string, string | number>) {
  const scheme = VERIFIED_CATALOGUE.schemes.find((item) => item.id === id);
  if (!scheme) throw new Error(`Missing fixture ${id}`);
  return toResultView(matchScheme(scheme, facts));
}

describe('result display contract', () => {
  it('labels a verified possible match as a pointer and cites the rules', () => {
    const view = fixtureView('verified-two-rules', { occupation: 'farmer', bankAccount: 'yes' });
    expect(view.status).toBe('possible_match');
    expect(view.statusLabel).toContain('pointer, not a decision');
    expect(view.tone).toBe('positive');
    expect(view.why.some((line) => line.startsWith('Passed —'))).toBe(true);
    expect(view.unverifiedNotice).toBeNull();
    expect(view.sourceUrl).toMatch(/^https:\/\//);
    expect(view.lastReviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(JSON.stringify(view)).not.toContain('eligible');
  });

  it('shows failing and missing reasons for other statuses', () => {
    const failed = fixtureView('verified-two-rules', { occupation: 'farmer', bankAccount: 'no' });
    expect(failed.statusLabel).toBe('Does not appear to match');
    expect(failed.tone).toBe('negative');
    expect(failed.why.some((line) => line.startsWith('Did not match —'))).toBe(true);

    const missing = fixtureView('verified-two-rules', { occupation: 'farmer' });
    expect(missing.statusLabel).toBe('Needs information');
    expect(missing.tone).toBe('warning');
    expect(missing.why.some((line) => line.startsWith('Missing answer — bankAccount'))).toBe(true);
  });

  it('explains information_only results from unverified production rules', () => {
    const scheme = loadCatalogue().schemes.find((item) => item.id === 'apy');
    if (!scheme) throw new Error('Missing unverified test scheme');
    const view = toResultView(matchScheme(scheme, { bankAccount: 'no' }));
    expect(view.status).toBe('information_only');
    expect(view.statusLabel).toBe('Information only');
    expect(view.tone).toBe('neutral');
    expect(view.why.every((line) => !line.startsWith('Passed —') && !line.startsWith('Did not match —'))).toBe(true);
    expect(view.unverifiedNotice).toContain('not verified against official sources');
    expect(view.officialOnlyChecks.length).toBeGreaterThan(0);
    expect(JSON.stringify(view)).not.toContain('eligible');
  });
});
