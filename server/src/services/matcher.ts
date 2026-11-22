import type { Catalogue, Scheme, SchemeRule } from './catalogue';

export type FactValue = string | number | boolean | null | undefined;
export type Facts = Record<string, FactValue>;
export type MatchStatus = 'possible_match' | 'needs_information' | 'not_matched' | 'information_only';
export type RuleOutcome = 'pass' | 'fail' | 'unknown';

export type RuleEvaluation = {
  field: string;
  operator: string;
  expected: unknown;
  actual: FactValue;
  outcome: RuleOutcome;
  reasonKey: string;
  /** Cites the exact rule that was evaluated. */
  reason: string;
  verified: boolean;
};

export type MatchResult = {
  schemeId: string;
  status: MatchStatus;
  passed: RuleEvaluation[];
  failed: RuleEvaluation[];
  missingFacts: string[];
  officialOnlyChecks: string[];
  sourceUrl: string;
  lastReviewed: string;
  verificationStatus: 'unverified' | 'verified';
  explanation: string;
};

function isMissing(value: FactValue): boolean {
  return value === undefined || value === null || value === '';
}

function comparable(value: FactValue): FactValue {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const asNumber = Number(trimmed);
  return Number.isFinite(asNumber) ? asNumber : trimmed;
}

function citation(rule: SchemeRule, detail: string): string {
  return `${rule.reasonKey}: ${rule.field} ${rule.operator} ${JSON.stringify(rule.value)} — ${detail}`;
}

/** Three-valued evaluation. A missing answer is unknown, never false. */
export function evaluateRule(rule: SchemeRule, facts: Facts): RuleEvaluation {
  const actual = facts[rule.field];
  const base = {
    field: rule.field,
    operator: rule.operator,
    expected: rule.value,
    actual,
    reasonKey: rule.reasonKey,
    verified: rule.verified,
  };

  if (isMissing(actual)) {
    return {
      ...base,
      outcome: 'unknown',
      reason: citation(rule, 'no answer was provided; treated as unknown'),
    };
  }

  const left = comparable(actual);
  switch (rule.operator) {
    case 'equals': {
      const expected = comparable(rule.value as string);
      const passed = left === expected;
      return {
        ...base,
        outcome: passed ? 'pass' : 'fail',
        reason: citation(rule, `the answer was ${JSON.stringify(actual)}`),
      };
    }
    case 'oneOf': {
      const options = (rule.value as string[]).map((option) => comparable(option));
      const passed = options.includes(left);
      return {
        ...base,
        outcome: passed ? 'pass' : 'fail',
        reason: citation(rule, `the answer was ${JSON.stringify(actual)}`),
      };
    }
    case 'betweenInclusive': {
      const [min, max] = rule.value as number[];
      const numeric = typeof left === 'number' ? left : Number.NaN;
      if (!Number.isFinite(numeric)) {
        return {
          ...base,
          outcome: 'unknown',
          reason: citation(rule, 'the answer is not a number'),
        };
      }
      const passed = numeric >= min && numeric <= max;
      return {
        ...base,
        outcome: passed ? 'pass' : 'fail',
        reason: citation(
          rule,
          `${numeric} is ${passed ? 'within' : 'outside'} the inclusive range ${min}–${max}`,
        ),
      };
    }
    default:
      throw new Error(`Unsupported matching operator: ${rule.operator}`);
  }
}

export function matchScheme(scheme: Scheme, facts: Facts): MatchResult {
  const common = {
    schemeId: scheme.id,
    officialOnlyChecks: scheme.officialOnlyChecks,
    sourceUrl: scheme.sourceUrl,
    lastReviewed: scheme.lastReviewed,
    verificationStatus: scheme.verification.status,
  };

  const unverified =
    scheme.verification.status !== 'verified' ||
    scheme.rules.length === 0 ||
    scheme.rules.some((rule) => !rule.verified);

  if (unverified) {
    return {
      ...common,
      status: 'information_only',
      passed: [],
      failed: [],
      missingFacts: [...new Set(scheme.rules.map((rule) => rule.field))].filter(
        (field) => isMissing(facts[field]),
      ),
      explanation:
        'The rules for this scheme are not verified against the official source, so no match claim is made. Check official conditions, documents, quotas, and current dates before applying.',
    };
  }

  const evaluations = scheme.rules.map((rule) => evaluateRule(rule, facts));
  const passed = evaluations.filter((item) => item.outcome === 'pass');
  const failed = evaluations.filter((item) => item.outcome === 'fail');
  const missingFacts = [...new Set(evaluations.filter((item) => item.outcome === 'unknown').map((item) => item.field))];

  if (failed.length > 0) {
    return {
      ...common,
      status: 'not_matched',
      passed,
      failed,
      missingFacts,
      explanation: `This scheme does not appear to match: ${failed.map((item) => item.reason).join('; ')}.`,
    };
  }
  if (missingFacts.length > 0) {
    return {
      ...common,
      status: 'needs_information',
      passed,
      failed,
      missingFacts,
      explanation: `Add the missing answers to check the rules: ${missingFacts.join(', ')}. Official-only checks still apply.`,
    };
  }
  return {
    ...common,
    status: 'possible_match',
    passed,
    failed,
    missingFacts,
    explanation:
      'All checked conditions passed. This is a pointer, not a decision; official conditions, documents, quotas, and current dates must still be checked.',
  };
}

export function matchCatalogue(catalogue: Catalogue, facts: Facts): MatchResult[] {
  return catalogue.schemes.map((scheme) => matchScheme(scheme, facts));
}
