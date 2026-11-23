import { formatRupees } from '../lib/format';
import { flowScale, shareOf } from '../lib/flow';

export type AllocationSegment = {
  key: string;
  label: string;
  value: number;
  color: string;
};

const TEAL = '#0e6b5f';
const NAVY = '#24344d';
const INFO = '#175cd3';
const GOLD = '#c28a00';
const ROSE = '#b42318';

/** Stacked income-allocation bar. Widths are visual scaling of API-provided totals only. */
export function AllocationBar({
  income,
  essentials,
  existingEmis,
  savings,
  surplus,
}: {
  income: number;
  essentials: number;
  existingEmis: number;
  savings: number;
  surplus: number;
}) {
  const segments: AllocationSegment[] =
    income <= 0
      ? []
      : ([
          { key: 'essentials', label: 'Essentials', value: Math.max(0, essentials - existingEmis), color: NAVY },
          { key: 'emis', label: 'Existing EMIs', value: Math.max(0, existingEmis), color: INFO },
          { key: 'savings', label: 'Savings', value: Math.max(0, savings), color: TEAL },
          surplus > 0
            ? { key: 'surplus', label: 'Surplus', value: surplus, color: GOLD }
            : { key: 'deficit', label: 'Shortfall', value: -surplus, color: ROSE },
        ] as AllocationSegment[]);

  const scale = income > 0 ? income : 1;

  return (
    <div className="allocation">
      <div className="allocation-bar" role="img" aria-label={`Income allocation of ${formatRupees(income)}`}>
        {segments.map((segment) => (
          <span
            key={segment.key}
            style={{ width: `${(segment.value / scale) * 100}%`, background: segment.color }}
          />
        ))}
      </div>
      <ul className="allocation-legend">
        {segments.map((segment) => (
          <li key={segment.key}>
            <i style={{ background: segment.color }} aria-hidden="true" />
            {segment.label} · {formatRupees(segment.value)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export type CategorySlice = {
  category: string;
  label: string;
  amount: number;
  isEmi: boolean;
  share: number;
};

/** Per-category spending rows with proportional bars. Shares are visual scaling only. */
export function CategoryBars({ slices }: { slices: CategorySlice[] }) {
  if (slices.length === 0) return null;
  const max = Math.max(...slices.map((slice) => slice.amount), 1);
  return (
    <dl className="category-rows">
      {slices.map((slice) => (
        <div className={`category-row${slice.isEmi ? ' is-emi' : ''}`} key={slice.category}>
          <dt>{slice.label}</dt>
          <dd>{formatRupees(slice.amount)}</dd>
          <div className="category-track" aria-hidden="true">
            <i style={{ width: `${(slice.amount / max) * 100}%` }} />
          </div>
          <p className="category-sub">
            {slice.isEmi ? 'Existing EMI · ' : ''}
            {slice.share}% of income
          </p>
        </div>
      ))}
    </dl>
  );
}

export type FlowSegment = {
  key: string;
  label: string;
  amount: number;
  color: string;
  /** Whether the segment is dark enough for white in-band text. */
  onDark: boolean;
};

const FLOW_COLORS = {
  essentials: NAVY,
  emis: INFO,
  savings: TEAL,
  surplus: GOLD,
  deficit: ROSE,
} as const;

/**
 * Interactive income-flow band for the Budget screen. Segments are buttons so
 * pointer, touch, and keyboard users can select one; selection cross-highlights
 * the matching category rows and updates the readout. All widths and shares
 * derive from API-provided totals; `income` is the single denominator for
 * every percentage shown.
 */
export function IncomeFlow({
  income,
  essentials,
  existingEmis,
  savings,
  surplus,
  selected,
  onSelect,
}: {
  income: number;
  essentials: number;
  existingEmis: number;
  savings: number;
  surplus: number;
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  if (income <= 0) return null;

  // Surplus: the bar is income, so every width and label is a share of income.
  // Deficit: the bar is what the household has committed, so every width and
  // label is a share of commitments, and the uncovered part is drawn as a
  // striped overlay instead of a stacked segment (a shortfall is not an extra
  // category on top of the commitments — it is the part of them income misses).
  const deficit = surplus < 0 ? -surplus : 0;
  const isDeficit = deficit > 0;
  const outflow = Math.max(0, essentials) + Math.max(0, savings);
  const scale = isDeficit ? Math.max(outflow, 1) : flowScale(income, essentials, savings);
  const base = isDeficit ? outflow : income;
  const baseLabel = isDeficit ? 'commitments' : 'income';
  const gapRatio = isDeficit ? Math.min(1, deficit / Math.max(outflow, 1)) : 0;
  const gapShare = Math.round(gapRatio * 100);

  const segments: FlowSegment[] = [
    { key: 'essentials', label: 'Essentials', amount: Math.max(0, essentials - existingEmis), color: FLOW_COLORS.essentials, onDark: true },
    { key: 'emis', label: 'Existing EMIs', amount: Math.max(0, existingEmis), color: FLOW_COLORS.emis, onDark: true },
    { key: 'savings', label: 'Savings', amount: Math.max(0, savings), color: FLOW_COLORS.savings, onDark: true },
  ];
  if (!isDeficit) {
    segments.push({ key: 'surplus', label: 'Surplus', amount: surplus, color: FLOW_COLORS.surplus, onDark: false });
  }

  return (
    <div className="flow">
      <div
        className={`flow-band${selected !== null ? ' has-selection' : ''}${isDeficit ? ' is-deficit' : ''}`}
        role="group"
        aria-label={isDeficit ? 'How your commitments are covered' : 'How your income is allocated'}
      >
        {segments.map((segment) => {
          const share = shareOf(segment.amount, base);
          const active = selected === segment.key;
          return (
            <button
              key={segment.key}
              type="button"
              className="flow-seg"
              data-tone={segment.onDark ? 'dark' : 'light'}
              style={{ width: `${(segment.amount / scale) * 100}%`, background: segment.color }}
              aria-pressed={active}
              aria-label={`${segment.label}, ${formatRupees(segment.amount)}, ${share} percent of ${baseLabel}`}
              onClick={() => onSelect(active ? null : segment.key)}
            >
              {share >= 20 && (
                <span className="flow-seg-label" aria-hidden="true">
                  <strong>{segment.label}</strong>
                  <span>{share}%</span>
                </span>
              )}
            </button>
          );
        })}
        {isDeficit && (
          <span
            className="flow-gap-overlay"
            style={{ width: `${gapRatio * 100}%` }}
            aria-hidden="true"
          />
        )}
      </div>
      <ul className="flow-legend">
        {segments.map((segment) => (
          <li key={segment.key}>
            <button
              type="button"
              className={`flow-legend-item${selected === segment.key ? ' is-active' : ''}`}
              onClick={() => onSelect(selected === segment.key ? null : segment.key)}
              aria-pressed={selected === segment.key}
            >
              <i style={{ background: segment.color }} aria-hidden="true" />
              {segment.label} · {formatRupees(segment.amount)} · {shareOf(segment.amount, base)}% of {baseLabel}
            </button>
          </li>
        ))}
      </ul>
      {isDeficit && (
        <p className="flow-gap">
          <i aria-hidden="true" />
          <span>
            <strong>{formatRupees(deficit)}</strong> of commitments isn&rsquo;t covered by income
            ({gapShare}%).
          </span>
        </p>
      )}
    </div>
  );
}
