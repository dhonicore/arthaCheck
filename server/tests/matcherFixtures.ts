import type { Catalogue, Scheme, SchemeRule } from '../src/services/catalogue';

const verified = (rule: Omit<SchemeRule, 'verified'>): SchemeRule => ({
  ...rule,
  verified: true,
  sourceUrl: 'https://example.invalid/test-source',
  supportingCondition: 'Test fixture condition; not an official scheme rule.',
  accessDate: '2026-11-22',
});

function scheme(id: string, rules: SchemeRule[]): Scheme {
  return {
    id,
    name: { en: `Verified test scheme ${id}`, kn: 'TODO(VERIFY)' },
    jurisdiction: 'IN',
    sourceUrl: `https://example.invalid/${id}`,
    sourceStatus: 'reachable',
    lastReviewed: '2026-11-22',
    verification: { status: 'verified', note: 'Test fixture only — not an official scheme rule.' },
    profileFields: [...new Set(rules.map((rule) => rule.field))],
    rules,
    officialOnlyChecks: ['Check the official page for current conditions'],
  };
}

/** Test-only catalogue with explicitly verified fixture rules. Never shipped as scheme data. */
export const VERIFIED_CATALOGUE: Catalogue = {
  catalogueVersion: 'test-verified-1',
  reviewDate: '2026-11-22',
  caveat: 'Test fixture only; official checks still apply.',
  verificationNote: 'Rules in this fixture are verified for deterministic engine tests only.',
  profileFields: {
    age: { label: 'Age', type: 'text', optional: true, why: 'Test fixture.' },
    occupation: {
      label: 'Occupation', type: 'select',
      options: ['farmer', 'street_vendor', 'unorganised_worker', 'salaried', 'artisan', 'other'],
      optional: true, why: 'Test fixture.',
    },
    bankAccount: {
      label: 'Account', type: 'select', options: ['yes', 'no', 'unsure'],
      optional: true, why: 'Test fixture.',
    },
    gender: {
      label: 'Gender', type: 'select', options: ['woman', 'man', 'other'],
      optional: true, why: 'Test fixture.',
    },
    livingArea: {
      label: 'Area', type: 'select', options: ['urban', 'rural'],
      optional: true, why: 'Test fixture.',
    },
  },
  schemes: [
    scheme('verified-age-18-40', [verified({ field: 'age', operator: 'betweenInclusive', value: [18, 40], reasonKey: 'age_18_40' })]),
    scheme('verified-age-18-50', [verified({ field: 'age', operator: 'betweenInclusive', value: [18, 50], reasonKey: 'age_18_50' })]),
    scheme('verified-age-18-70', [verified({ field: 'age', operator: 'betweenInclusive', value: [18, 70], reasonKey: 'age_18_70' })]),
    scheme('verified-vendor', [verified({ field: 'occupation', operator: 'oneOf', value: ['street_vendor'], reasonKey: 'street_vendor' })]),
    scheme('verified-worker', [verified({ field: 'occupation', operator: 'equals', value: 'unorganised_worker', reasonKey: 'unorganised_worker' })]),
    scheme('verified-entrepreneur', [
      verified({ field: 'gender', operator: 'equals', value: 'woman', reasonKey: 'woman' }),
      verified({ field: 'occupation', operator: 'oneOf', value: ['salaried', 'other'], reasonKey: 'enterprise' }),
    ]),
    scheme('verified-farmer', [verified({ field: 'occupation', operator: 'equals', value: 'farmer', reasonKey: 'farmer' })]),
    scheme('verified-urban', [verified({ field: 'livingArea', operator: 'equals', value: 'urban', reasonKey: 'urban' })]),
    scheme('verified-two-rules', [
      verified({ field: 'occupation', operator: 'equals', value: 'farmer', reasonKey: 'farmer' }),
      verified({ field: 'bankAccount', operator: 'equals', value: 'yes', reasonKey: 'account' }),
    ]),
  ],
};
