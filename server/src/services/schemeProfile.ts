import { ValidationError } from '../errors';
import { loadCatalogue } from './catalogue';
import { requireObject } from './validation';

/** Only known optional categorical answers are accepted; nothing sensitive is collected. */
export function validateSchemeAnswers(raw: unknown): Record<string, string> {
  const body = requireObject(raw);
  const { profileFields } = loadCatalogue();
  const answers: Record<string, string> = {};

  for (const [key, value] of Object.entries(body)) {
    if (!(key in profileFields)) throw new ValidationError(`Unknown or disallowed profile field: ${key}`);
    if (value === null || value === undefined || value === '') continue;
    if (typeof value !== 'string') throw new ValidationError(`${key} must be text`);

    const field = profileFields[key];
    const answer = value.trim();
    if (field.type === 'select' && !field.options?.includes(answer)) {
      throw new ValidationError(`${key} must be one of: ${field.options?.join(', ')}`);
    }
    if (answer.length > 120) throw new ValidationError(`${key} is too long`);
    answers[key] = answer;
  }

  return answers;
}
