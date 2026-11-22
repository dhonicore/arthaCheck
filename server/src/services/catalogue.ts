import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ValidationError } from '../errors';

export type ProfileField = {
  label: string;
  type: 'text' | 'select';
  options?: string[];
  optional: true;
  why: string;
};

export type SchemeRule = {
  field: string;
  operator: 'equals' | 'oneOf' | 'betweenInclusive';
  value: string | string[] | number[];
  reasonKey: string;
  verified: boolean;
  sourceUrl?: string;
  supportingCondition?: string;
  accessDate?: string;
};

export type Scheme = {
  id: string;
  name: { en: string; kn: string };
  jurisdiction: 'IN' | 'KA';
  sourceUrl: string;
  sourceStatus: 'reachable' | 'link_broken_404' | 'certificate_error' | 'dns_error';
  lastReviewed: string;
  verification: { status: 'unverified' | 'verified'; note: string };
  profileFields: string[];
  rules: SchemeRule[];
  officialOnlyChecks: string[];
};

export type Catalogue = {
  catalogueVersion: string;
  reviewDate: string;
  caveat: string;
  verificationNote: string;
  profileFields: Record<string, ProfileField>;
  schemes: Scheme[];
};

const cataloguePath = resolve(dirname(fileURLToPath(import.meta.url)), '../data/schemes.v1.json');
const FORBIDDEN = ['aadhaar', 'pan', 'account_number', 'accountnumber', 'document'];
const SOURCE_STATUSES = ['reachable', 'link_broken_404', 'certificate_error', 'dns_error'];
const OPERATORS = ['equals', 'oneOf', 'betweenInclusive'];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(`${path} must be a non-empty string`);
  }
  return value;
}

function requireModuleDate(value: unknown, path: string): string {
  const date = requireString(value, path);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    throw new ValidationError(`${path} must be an ISO date (YYYY-MM-DD)`);
  }
  return date;
}

/** Rejects any field that would ask for sensitive data or documents. */
export function validateCatalogue(value: unknown, expectedCount = 15): Catalogue {
  if (!isObject(value)) throw new ValidationError('Catalogue must be a JSON object');

  requireString(value.catalogueVersion, 'catalogueVersion');
  requireModuleDate(value.reviewDate, 'reviewDate');
  const caveat = requireString(value.caveat, 'caveat');
  if (!caveat.toLowerCase().includes('official')) {
    throw new ValidationError('caveat must mention official checks');
  }
  requireString(value.verificationNote, 'verificationNote');

  if (!isObject(value.profileFields)) throw new ValidationError('profileFields must be an object');
  const profileFields = value.profileFields;
  for (const [key, rawField] of Object.entries(profileFields)) {
    const lower = key.toLowerCase();
    if (FORBIDDEN.some((term) => lower.includes(term))) {
      throw new ValidationError(`profileFields.${key} asks for sensitive data or documents`);
    }
    if (!isObject(rawField)) throw new ValidationError(`profileFields.${key} must be an object`);
    requireString(rawField.label, `profileFields.${key}.label`);
    requireString(rawField.why, `profileFields.${key}.why`);
    if (rawField.optional !== true) throw new ValidationError(`profileFields.${key}.optional must be true`);
    if (rawField.type !== 'text' && rawField.type !== 'select') {
      throw new ValidationError(`profileFields.${key}.type must be text or select`);
    }
    if (rawField.type === 'select') {
      if (!Array.isArray(rawField.options) || rawField.options.length === 0 ||
        !rawField.options.every((option) => typeof option === 'string' && option.length > 0)) {
        throw new ValidationError(`profileFields.${key}.options must be a non-empty string array`);
      }
    } else if (rawField.options !== undefined) {
      throw new ValidationError(`profileFields.${key} has options but is not a select field`);
    }
  }

  if (!Array.isArray(value.schemes)) throw new ValidationError('schemes must be an array');
  if (value.schemes.length !== expectedCount) {
    throw new ValidationError(`schemes must contain exactly ${expectedCount} records`);
  }

  const ids = new Set<string>();
  for (const [index, rawScheme] of value.schemes.entries()) {
    const path = `schemes[${index}]`;
    if (!isObject(rawScheme)) throw new ValidationError(`${path} must be an object`);
    const id = requireString(rawScheme.id, `${path}.id`);
    if (ids.has(id)) throw new ValidationError(`Duplicate scheme id: ${id}`);
    ids.add(id);

    if (!isObject(rawScheme.name)) throw new ValidationError(`${path}.name must be an object`);
    requireString(rawScheme.name.en, `${path}.name.en`);
    requireString(rawScheme.name.kn, `${path}.name.kn`);
    if (rawScheme.jurisdiction !== 'IN' && rawScheme.jurisdiction !== 'KA') {
      throw new ValidationError(`${path}.jurisdiction must be IN or KA`);
    }

    const sourceUrl = requireString(rawScheme.sourceUrl, `${path}.sourceUrl`);
    if (!sourceUrl.startsWith('https://')) throw new ValidationError(`${path}.sourceUrl must be https`);
    if (typeof rawScheme.sourceStatus !== 'string' || !SOURCE_STATUSES.includes(rawScheme.sourceStatus)) {
      throw new ValidationError(`${path}.sourceStatus is invalid`);
    }
    requireModuleDate(rawScheme.lastReviewed, `${path}.lastReviewed`);

    if (!isObject(rawScheme.verification)) throw new ValidationError(`${path}.verification must be an object`);
    if (rawScheme.verification.status !== 'unverified' && rawScheme.verification.status !== 'verified') {
      throw new ValidationError(`${path}.verification.status is invalid`);
    }
    requireString(rawScheme.verification.note, `${path}.verification.note`);

    if (!Array.isArray(rawScheme.profileFields) ||
      !rawScheme.profileFields.every((field) => typeof field === 'string' && field in profileFields)) {
      throw new ValidationError(`${path}.profileFields must reference known profile fields`);
    }

    if (!Array.isArray(rawScheme.rules)) throw new ValidationError(`${path}.rules must be an array`);
    if (
      rawScheme.verification.status === 'verified' &&
      rawScheme.rules.some((rule) => !isObject(rule) || rule.verified !== true)
    ) {
      throw new ValidationError(`${path}: a verified scheme needs every rule verified`);
    }
    for (const [ruleIndex, rawRule] of rawScheme.rules.entries()) {
      const rulePath = `${path}.rules[${ruleIndex}]`;
      if (!isObject(rawRule)) throw new ValidationError(`${rulePath} must be an object`);
      if (typeof rawRule.field !== 'string' || !(rawRule.field in profileFields)) {
        throw new ValidationError(`${rulePath}.field must reference a known profile field`);
      }
      if (typeof rawRule.operator !== 'string' || !OPERATORS.includes(rawRule.operator)) {
        throw new ValidationError(`${rulePath}.operator is invalid`);
      }
      if (rawRule.operator === 'oneOf') {
        if (!Array.isArray(rawRule.value) || !rawRule.value.every((entry) => typeof entry === 'string')) {
          throw new ValidationError(`${rulePath}.value must be a string array for "oneOf"`);
        }
      } else if (rawRule.operator === 'betweenInclusive') {
        if (!Array.isArray(rawRule.value) || rawRule.value.length !== 2 ||
          !rawRule.value.every((entry) => typeof entry === 'number' && Number.isFinite(entry)) ||
          rawRule.value[0] > rawRule.value[1]) {
          throw new ValidationError(`${rulePath}.value must be an ascending [min, max] number pair`);
        }
      } else if (typeof rawRule.value !== 'string') {
        throw new ValidationError(`${rulePath}.value must be a string`);
      }
      requireString(rawRule.reasonKey, `${rulePath}.reasonKey`);
      if (typeof rawRule.verified !== 'boolean') {
        throw new ValidationError(`${rulePath}.verified must be a boolean`);
      }
      if (rawScheme.verification.status === 'unverified' && rawRule.verified !== false) {
        throw new ValidationError(`${rulePath}.verified cannot be true on an unverified scheme`);
      }
      if (rawRule.verified === true) {
        const evidenceUrl = requireString(rawRule.sourceUrl, `${rulePath}.sourceUrl`);
        if (!evidenceUrl.startsWith('https://')) {
          throw new ValidationError(`${rulePath}.sourceUrl must be https`);
        }
        requireString(rawRule.supportingCondition, `${rulePath}.supportingCondition`);
        requireModuleDate(rawRule.accessDate, `${rulePath}.accessDate`);
      }
    }

    if (!Array.isArray(rawScheme.officialOnlyChecks) || rawScheme.officialOnlyChecks.length === 0 ||
      !rawScheme.officialOnlyChecks.every((check) => typeof check === 'string' && check.length > 0)) {
      throw new ValidationError(`${path}.officialOnlyChecks must be a non-empty string array`);
    }
  }

  return value as Catalogue;
}

export function loadCatalogue(): Catalogue {
  return validateCatalogue(JSON.parse(readFileSync(cataloguePath, 'utf8')) as unknown);
}
