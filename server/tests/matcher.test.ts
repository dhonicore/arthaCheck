import { describe, expect, it } from 'vitest';
import { loadCatalogue, validateCatalogue } from '../src/services/catalogue';
import { evaluateRule, matchCatalogue, matchScheme, type MatchResult } from '../src/services/matcher';
import { VERIFIED_CATALOGUE } from './matcherFixtures';

function result(id: string, facts: Record<string, string | number>): MatchResult {
  const scheme = VERIFIED_CATALOGUE.schemes.find((item) => item.id === id);
  if (!scheme) throw new Error(`Missing fixture ${id}`);
  return matchScheme(scheme, facts);
}

describe('deterministic scheme matcher', () => {
  it('accepts the verified fixture catalogue structure', () => {
    expect(() => validateCatalogue(VERIFIED_CATALOGUE, VERIFIED_CATALOGUE.schemes.length)).not.toThrow();
  });

  it('returns possible_match when every verified rule passes', () => {
    const matched = result('verified-two-rules', { occupation: 'farmer', bankAccount: 'yes' });
    expect(matched.status).toBe('possible_match');
    expect(matched.passed).toHaveLength(2);
    expect(matched.failed).toHaveLength(0);
    expect(matched.missingFacts).toEqual([]);
    expect(matched.passed[0].reason).toContain('occupation equals "farmer"');
    expect(matched.explanation).toContain('pointer, not a decision');
  });

  it('returns not_matched with the exact failing rule', () => {
    const unmatched = result('verified-two-rules', { occupation: 'farmer', bankAccount: 'no' });
    expect(unmatched.status).toBe('not_matched');
    expect(unmatched.failed).toHaveLength(1);
    expect(unmatched.failed[0].field).toBe('bankAccount');
    expect(unmatched.failed[0].reason).toContain('bankAccount equals "yes"');
    expect(unmatched.passed).toHaveLength(1);
  });

  it('treats missing answers as unknown and reports missing facts', () => {
    const unknown = result('verified-two-rules', { occupation: 'farmer' });
    expect(unknown.status).toBe('needs_information');
    expect(unknown.missingFacts).toEqual(['bankAccount']);
    expect(unknown.failed).toHaveLength(0);
    expect(unknown.passed).toHaveLength(1);

    const blank = result('verified-two-rules', { occupation: '', bankAccount: '' });
    expect(blank.status).toBe('needs_information');
    expect(blank.missingFacts).toEqual(['occupation', 'bankAccount']);
  });

  it('handles inclusive age boundaries 18, 40, 50 and 70 exactly', () => {
    expect(result('verified-age-18-40', { age: 18 }).status).toBe('possible_match');
    expect(result('verified-age-18-40', { age: 40 }).status).toBe('possible_match');
    expect(result('verified-age-18-40', { age: 17 }).status).toBe('not_matched');
    expect(result('verified-age-18-40', { age: 41 }).status).toBe('not_matched');

    expect(result('verified-age-18-50', { age: 50 }).status).toBe('possible_match');
    expect(result('verified-age-18-50', { age: 51 }).status).toBe('not_matched');

    expect(result('verified-age-18-70', { age: 70 }).status).toBe('possible_match');
    expect(result('verified-age-18-70', { age: 71 }).status).toBe('not_matched');

    expect(result('verified-age-18-40', { age: '40' }).status).toBe('possible_match');
    expect(result('verified-age-18-40', {}).status).toBe('needs_information');
  });

  it('evaluates equals and oneOf with three-valued outcomes', () => {
    expect(result('verified-vendor', { occupation: 'street_vendor' }).status).toBe('possible_match');
    expect(result('verified-vendor', { occupation: 'farmer' }).status).toBe('not_matched');
    expect(result('verified-worker', { occupation: 'unorganised_worker' }).status).toBe('possible_match');

    const rule = VERIFIED_CATALOGUE.schemes[4].rules[0];
    expect(evaluateRule(rule, { occupation: 'unorganised_worker' }).outcome).toBe('pass');
    expect(evaluateRule(rule, { occupation: undefined }).outcome).toBe('unknown');
  });

  it('supports the five plan test profiles deterministically', () => {
    const profiles: Record<string, Record<string, string>> = {
      vendor: { occupation: 'street_vendor' },
      worker: { occupation: 'unorganised_worker' },
      entrepreneur: { gender: 'woman', occupation: 'salaried' },
      farmer: { occupation: 'farmer' },
      urban: { livingArea: 'urban' },
    };
    const expectations: Record<string, string> = {
      vendor: 'verified-vendor',
      worker: 'verified-worker',
      entrepreneur: 'verified-entrepreneur',
      farmer: 'verified-farmer',
      urban: 'verified-urban',
    };
    for (const [name, facts] of Object.entries(profiles)) {
      const first = result(expectations[name], facts);
      const second = result(expectations[name], facts);
      expect(first.status).toBe('possible_match');
      expect(second).toEqual(first);
    }
  });

  it('lets verified production rules produce preliminary statuses', () => {
    const catalogue = loadCatalogue();
    const allAnswers = {
      occupation: 'street_vendor', gender: 'woman', socialCategory: 'sc',
      bankAccount: 'yes', incomeBand: 'low', livingArea: 'urban',
      needsGirlChildAccount: 'yes', needsHousing: 'yes',
      plansMicroEnterprise: 'yes', needsSocialAssistance: 'yes', ageBand: '18-40',
    };
    const byId = new Map(matchCatalogue(catalogue, allAnswers).map((item) => [item.schemeId, item]));

    expect(byId.get('pmsby')?.status).toBe('possible_match');
    expect(byId.get('pmjjby')?.status).toBe('possible_match');
    expect(byId.get('pmsvanidhi')?.status).toBe('possible_match');
    expect(byId.get('pmjdy')?.status).toBe('not_matched');
    expect(byId.get('eshram')?.status).toBe('not_matched');
    expect(byId.get('pmsby')?.passed[0].reason).toContain('ageBand oneOf');
    expect(JSON.stringify([...byId.values()])).not.toContain('eligible');

    const missing = new Map(
      matchCatalogue(catalogue, { occupation: 'street_vendor' }).map((item) => [item.schemeId, item]),
    );
    expect(missing.get('pmsby')?.status).toBe('needs_information');
    expect(missing.get('pmsby')?.missingFacts).toContain('ageBand');
    expect(missing.get('pmsvanidhi')?.status).toBe('possible_match');
  });

  it('keeps every unverified production scheme at information_only', () => {
    const catalogue = loadCatalogue();
    const verifiedIds = new Set(['pmjdy', 'pmsby', 'pmjjby', 'eshram', 'pmsvanidhi']);
    const allAnswers = {
      occupation: 'street_vendor', gender: 'woman', bankAccount: 'yes',
      ageBand: '18-40', incomeBand: 'low', livingArea: 'urban',
      needsGirlChildAccount: 'yes', needsHousing: 'yes',
      plansMicroEnterprise: 'yes', needsSocialAssistance: 'yes',
    };
    const unverified = matchCatalogue(catalogue, allAnswers).filter(
      (item) => !verifiedIds.has(item.schemeId),
    );
    expect(unverified).toHaveLength(10);
    for (const item of unverified) {
      expect(item.status).toBe('information_only');
      expect(item.verificationStatus).toBe('unverified');
      expect(item.explanation).toContain('not verified');
      expect(item.passed).toEqual([]);
      expect(item.failed).toEqual([]);
      expect(item.officialOnlyChecks.length).toBeGreaterThan(0);
    }
  });
});
