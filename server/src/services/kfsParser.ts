export const KFS_FIELDS = [
  'lender',
  'principal',
  'interestRate',
  'apr',
  'tenure',
  'emi',
  'processingFee',
  'hasRepaymentSchedule',
] as const;

export type KfsField = (typeof KFS_FIELDS)[number];
export type Confidence = 'high' | 'medium' | 'low';
export type CandidateValue = string | number | boolean | null;
export type FieldKind = 'text' | 'money' | 'percent' | 'tenure' | 'boolean';

export type Candidate = {
  field: KfsField;
  value: CandidateValue;
  unit: string | null;
  sourceSnippet: string | null;
  confidence: Confidence | null;
  note: string | null;
};

export type KfsCandidates = Record<KfsField, Candidate>;

export type Provenance = 'extracted' | 'user_edited';
/** API shape: adds how the value entered the app. */
export type ReviewCandidate = Candidate & { provenance: Provenance | null };

export const FIELD_KIND: Record<KfsField, FieldKind> = {
  lender: 'text',
  principal: 'money',
  interestRate: 'percent',
  apr: 'percent',
  tenure: 'tenure',
  emi: 'money',
  processingFee: 'money',
  hasRepaymentSchedule: 'boolean',
};

const LABELS: Record<KfsField, readonly string[]> = {
  lender: ['lender name', 'name of lender', 'lending institution', 'lender'],
  principal: ['sanctioned loan amount', 'loan amount', 'principal amount', 'amount of loan', 'principal'],
  interestRate: ['rate of interest', 'interest rate', 'nominal interest rate', 'roi'],
  apr: ['annual percentage rate', 'annualised percentage rate', 'annualized percentage rate', 'apr'],
  tenure: ['loan tenure', 'repayment tenure', 'tenure', 'tenor', 'duration', 'term'],
  emi: ['equated monthly instalment', 'equated monthly installment', 'monthly instalment', 'monthly installment', 'emi'],
  processingFee: ['processing charges', 'processing fee'],
  hasRepaymentSchedule: ['amortisation schedule', 'amortization schedule', 'repayment schedule', 'schedule of repayment'],
};

const PRIMARY_LABELS: Record<KfsField, readonly string[]> = {
  lender: ['lender', 'lender name', 'name of lender'],
  principal: ['loan amount', 'sanctioned loan amount', 'principal'],
  interestRate: ['interest rate', 'rate of interest'],
  apr: ['apr', 'annual percentage rate'],
  tenure: ['tenure', 'loan tenure', 'tenor'],
  emi: ['emi', 'equated monthly instalment', 'equated monthly installment'],
  processingFee: ['processing fee', 'processing charges'],
  hasRepaymentSchedule: ['repayment schedule', 'amortisation schedule', 'amortization schedule'],
};

const CONFIDENCE_RANK: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function labelPattern(labels: readonly string[]): string {
  const unique = [...new Set(labels.map((label) => label.toLowerCase()))].sort(
    (a, b) => b.length - a.length,
  );
  return `(?:^|[^a-z])(${unique.map(escapeRegExp).join('|')})(?![a-z])`;
}

const allLabelRegex = new RegExp(
  labelPattern(KFS_FIELDS.flatMap((field) => [...LABELS[field]])),
  'gi',
);

function blank(field: KfsField, note: string | null = null): Candidate {
  return { field, value: null, unit: null, sourceSnippet: null, confidence: null, note };
}

function ambiguous(snippet: string): Candidate {
  return {
    field: 'principal',
    value: null,
    unit: null,
    sourceSnippet: snippet,
    confidence: 'low',
    note: 'Multiple different values found; nothing was guessed',
  };
}

function toNumber(token: string): number | null {
  const parsed = Number(token.replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function distinct<T>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = JSON.stringify(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Bound a label's value window at the next real label, ignoring "(APR)"-style parentheticals. */
function windowFor(text: string, start: number): { window: string; end: number } {
  let end = Math.min(text.length, start + 180);
  allLabelRegex.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = allLabelRegex.exec(text)) !== null) {
    const boundary = match.index;
    if (boundary <= start) continue;
    if (text[boundary + match[0].length] === ')') continue;
    end = Math.min(end, boundary);
    break;
  }
  return { window: text.slice(start, end).trim(), end };
}

function moneyCandidate(field: KfsField, window: string, label: string): Candidate {
  const tokens = [...window.matchAll(/(\d[\d,]*(?:\.\d+)?)/g)].filter((match) => {
    const after = window.slice((match.index ?? 0) + match[0].length);
    return !/^\s*%/.test(after);
  });
  const values = distinct(tokens.map((match) => toNumber(match[1])).filter((v): v is number => v !== null));
  if (values.length === 0) return blank(field);
  if (values.length > 1) return { ...ambiguous(window), field };
  const hasCurrency = /(₹|rs\.?|inr)/i.test(window);
  const primary = PRIMARY_LABELS[field].includes(label.toLowerCase());
  return {
    field,
    value: values[0],
    unit: 'INR',
    sourceSnippet: window,
    confidence: hasCurrency && primary ? 'high' : 'medium',
    note: null,
  };
}

function percentCandidate(field: KfsField, window: string, label: string): Candidate {
  const values = distinct(
    [...window.matchAll(/(\d+(?:\.\d+)?)\s*%/g)]
      .map((match) => toNumber(match[1]))
      .filter((v): v is number => v !== null),
  );
  if (values.length === 0) return blank(field, 'No percentage value found');
  if (values.length > 1) return { ...ambiguous(window), field };
  return {
    field,
    value: values[0],
    unit: '% p.a.',
    sourceSnippet: window,
    confidence: PRIMARY_LABELS[field].includes(label.toLowerCase()) ? 'high' : 'medium',
    note: null,
  };
}

function tenureCandidate(field: KfsField, window: string, label: string): Candidate {
  const matches = [...window.matchAll(/(\d+(?:\.\d+)?)\s*(months?|yrs?|years?|m\b|y\b)/gi)];
  const values = distinct(
    matches.map((match) => {
      const amount = toNumber(match[1]);
      const rawUnit = match[2].toLowerCase();
      const unit = rawUnit.startsWith('m') ? 'months' : 'years';
      return { amount, unit };
    }),
  );
  if (values.length === 0) return blank(field, 'No month or year value found');
  if (values.length > 1) return { ...ambiguous(window), field };
  const explicitUnit = /months?|years?|yrs?/i.test(matches[0][2]);
  return {
    field,
    value: values[0].amount,
    unit: values[0].unit,
    sourceSnippet: window,
    confidence: explicitUnit && PRIMARY_LABELS[field].includes(label.toLowerCase()) ? 'high' : 'medium',
    note: null,
  };
}

function lenderCandidate(window: string, label: string): Candidate {
  const value = window
    .replace(new RegExp(`^${escapeRegExp(label)}`, 'i'), '')
    .replace(/^[\s:–—-]+/, '')
    .split(/[|,;]/)[0]
    .replace(/[.\s]+$/, '')
    .trim();
  if (!value) return blank('lender');
  return {
    field: 'lender',
    value,
    unit: null,
    sourceSnippet: window,
    confidence: PRIMARY_LABELS.lender.includes(label.toLowerCase()) ? 'high' : 'medium',
    note: null,
  };
}

function scheduleCandidate(window: string): Candidate {
  const negative = /\b(no|not|without|absent|unavailable)\b/i.test(window);
  const positive = /\b(attached|enclosed|included|provided|yes|available|annexed)\b/i.test(window);
  let value: boolean | null = null;
  let confidence: Confidence | null = null;
  let note: string | null = 'No repayment schedule statement found';
  if (negative) {
    value = false;
    confidence = 'high';
    note = null;
  } else if (positive) {
    value = true;
    confidence = 'high';
    note = null;
  } else if (window.length > 0) {
    // A bare heading does not establish presence; keep the snippet but no value.
    confidence = 'low';
    note = 'Schedule mentioned but presence is unclear';
  }
  return {
    field: 'hasRepaymentSchedule',
    value,
    unit: null,
    sourceSnippet: window.length > 0 ? window : null,
    confidence,
    note,
  };
}

function candidateFor(field: KfsField, window: string, label: string): Candidate {
  switch (FIELD_KIND[field]) {
    case 'money':
      return moneyCandidate(field, window, label);
    case 'percent':
      return percentCandidate(field, window, label);
    case 'tenure':
      return tenureCandidate(field, window, label);
    case 'text':
      return lenderCandidate(window, label);
    case 'boolean':
      return scheduleCandidate(window);
  }
}

/** Deterministic, label-based extraction. Never derives a value from another field. */
export function parseKfsText(text: string): KfsCandidates {
  const source = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  const result = {} as KfsCandidates;

  for (const field of KFS_FIELDS) {
    const regex = new RegExp(labelPattern(LABELS[field]), 'gi');
    const found: Candidate[] = [];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(source)) !== null) {
      const label = match[1];
      const { window } = windowFor(source, match.index);
      const candidate = candidateFor(field, window, label);
      if (candidate.value !== null || (candidate.confidence === 'low' && candidate.note !== null)) {
        found.push(candidate);
      }
    }

    const conflicting = found.find(
      (candidate) => candidate.confidence === 'low' && candidate.note !== null,
    );
    if (conflicting) {
      result[field] = { ...conflicting, field };
      continue;
    }

    const values = distinct(found.map((candidate) => candidate.value));
    if (values.length === 0) {
      result[field] = blank(field);
      continue;
    }
    if (values.length > 1) {
      result[field] = { ...ambiguous(found[0].sourceSnippet ?? ''), field };
      continue;
    }
    result[field] = found.reduce((best, candidate) =>
      (CONFIDENCE_RANK[candidate.confidence ?? 'low'] ?? 0) >
      (CONFIDENCE_RANK[best.confidence ?? 'low'] ?? 0)
        ? candidate
        : best,
    );
  }

  return result;
}
