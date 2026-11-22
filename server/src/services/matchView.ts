import type { MatchResult, MatchStatus } from './matcher';

export type ResultView = MatchResult & {
  statusLabel: string;
  tone: 'positive' | 'warning' | 'negative' | 'neutral';
  /** Readable, rule-citing lines for the "Why?" section. */
  why: string[];
  unverifiedNotice: string | null;
};

const LABELS: Record<MatchStatus, string> = {
  possible_match: 'Possible match — a pointer, not a decision',
  needs_information: 'Needs information',
  not_matched: 'Does not appear to match',
  information_only: 'Information only',
};

const TONES: Record<MatchStatus, ResultView['tone']> = {
  possible_match: 'positive',
  needs_information: 'warning',
  not_matched: 'negative',
  information_only: 'neutral',
};

export function toResultView(result: MatchResult): ResultView {
  const why = [
    ...result.passed.map((rule) => `Passed — ${rule.reason}`),
    ...result.failed.map((rule) => `Did not match — ${rule.reason}`),
    ...result.missingFacts.map((field) => `Missing answer — ${field}`),
  ];

  return {
    ...result,
    statusLabel: LABELS[result.status],
    tone: TONES[result.status],
    why,
    unverifiedNotice:
      result.status === 'information_only'
        ? 'The rules for this scheme are not verified against official sources, so this is information only. Check official conditions, documents, quotas, and current dates before applying.'
        : null,
  };
}
