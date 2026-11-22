import { ValidationError } from '../errors';
import { FIELD_KIND, KFS_FIELDS, type KfsField } from './kfsParser';

export type ValidatedField = {
  field: KfsField;
  value: string;
  unit: string | null;
};

export function validateFieldName(value: unknown): KfsField {
  if (typeof value !== 'string' || !KFS_FIELDS.includes(value as KfsField)) {
    throw new ValidationError(`Unknown KFS field: ${String(value)}`);
  }
  return value as KfsField;
}

/** Validates an explicit user value. No inference or defaulting of missing values. */
export function validateFieldValue(
  field: KfsField,
  raw: unknown,
  unitRaw: unknown,
): ValidatedField {
  switch (FIELD_KIND[field]) {
    case 'text': {
      if (typeof raw !== 'string' || raw.trim().length === 0) {
        throw new ValidationError('Enter a lender name (text)');
      }
      const value = raw.trim();
      if (value.length > 200) throw new ValidationError('Lender name is too long (200 characters max)');
      return { field, value, unit: null };
    }
    case 'money': {
      if (typeof raw !== 'number' || !Number.isSafeInteger(raw) || raw < 0) {
        throw new ValidationError(`${field} must be a whole number of rupees, zero or more`);
      }
      return { field, value: String(raw), unit: 'INR' };
    }
    case 'percent': {
      if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 100) {
        throw new ValidationError(`${field} must be a percentage between 0 and 100`);
      }
      return { field, value: String(raw), unit: '% p.a.' };
    }
    case 'tenure': {
      if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
        throw new ValidationError('Tenure must be a positive number');
      }
      if (typeof unitRaw !== 'string' || !['months', 'years'].includes(unitRaw.toLowerCase())) {
        throw new ValidationError('Tenure unit must be months or years');
      }
      return { field, value: String(raw), unit: unitRaw.toLowerCase() };
    }
    case 'boolean': {
      if (typeof raw !== 'boolean') {
        throw new ValidationError('Repayment-schedule presence must be true or false');
      }
      return { field, value: String(raw), unit: null };
    }
  }
}
