import { describe, expect, it } from 'vitest';
import { loadCatalogue, validateCatalogue } from '../src/services/catalogue';
import { ValidationError } from '../src/errors';

const EXPECTED_IDS = [
  'pmjdy', 'pmsby', 'pmjjby', 'apy', 'ssy', 'pmkisan', 'pmfby', 'eshram',
  'pmsvanidhi', 'pmvishwakarma', 'mudra', 'standupindia', 'pmegp', 'pmay_u', 'nsap',
];

function clone() {
  return JSON.parse(JSON.stringify(loadCatalogue())) as unknown as Record<string, unknown>;
}

describe('schemes.v1.json catalogue', () => {
  it('loads and contains exactly the 15 planned records', () => {
    const catalogue = loadCatalogue();
    expect(catalogue.schemes).toHaveLength(15);
    expect(catalogue.schemes.map((scheme) => scheme.id).sort()).toEqual([...EXPECTED_IDS].sort());
    expect(catalogue.catalogueVersion).toBe('2026-11-22');
    expect(catalogue.reviewDate).toBe('2026-11-22');
    expect(catalogue.caveat.toLowerCase()).toContain('official');
  });

  it('gives every record a source, review date, caveat and official-only checks', () => {
    for (const scheme of loadCatalogue().schemes) {
      expect(scheme.sourceUrl).toMatch(/^https:\/\//);
      expect(scheme.lastReviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(scheme.officialOnlyChecks.length).toBeGreaterThan(0);
      expect(scheme.verification.status).toBe('unverified');
      expect(scheme.rules.every((rule) => rule.verified === false)).toBe(true);
    }
  });

  it('references only known, non-sensitive profile fields', () => {
    const catalogue = loadCatalogue();
    const keys = Object.keys(catalogue.profileFields);
    expect(keys.some((key) => /aadhaar|accountnumber|account_number|document/i.test(key))).toBe(false);
    for (const field of Object.values(catalogue.profileFields)) {
      expect(field.optional).toBe(true);
      expect(field.why.length).toBeGreaterThan(0);
    }
    for (const scheme of catalogue.schemes) {
      for (const field of scheme.profileFields) expect(keys).toContain(field);
      for (const rule of scheme.rules) expect(keys).toContain(rule.field);
    }
  });

  it('rejects structural and privacy violations', () => {
    const noSource = clone();
    (noSource.schemes as Array<Record<string, unknown>>)[0].sourceUrl = '';
    expect(() => validateCatalogue(noSource)).toThrow(ValidationError);

    const wrongCount = clone();
    (wrongCount.schemes as unknown[]).pop();
    expect(() => validateCatalogue(wrongCount)).toThrow(/exactly 15/);

    const sensitive = clone();
    (sensitive.profileFields as Record<string, unknown>).aadhaarLinked = {
      label: 'Aadhaar', type: 'select', options: ['yes'], optional: true, why: 'x',
    };
    expect(() => validateCatalogue(sensitive)).toThrow(/sensitive data or documents/);

    const falselyVerified = clone();
    const firstScheme = (falselyVerified.schemes as Array<Record<string, unknown>>)[0];
    (firstScheme.rules as Array<Record<string, unknown>>)[0].verified = true;
    expect(() => validateCatalogue(falselyVerified)).toThrow(/cannot be true/);

    const unknownRuleField = clone();
    const scheme0 = (unknownRuleField.schemes as Array<Record<string, unknown>>)[0];
    (scheme0.rules as Array<Record<string, unknown>>)[0].field = 'notAField';
    expect(() => validateCatalogue(unknownRuleField)).toThrow(/known profile field/);

    const badUrl = clone();
    (badUrl.schemes as Array<Record<string, unknown>>)[0].sourceUrl = 'http://example.com';
    expect(() => validateCatalogue(badUrl)).toThrow(/must be https/);
  });
});
