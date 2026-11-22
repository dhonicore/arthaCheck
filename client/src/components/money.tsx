import { formatRupees } from '../lib/format';

export type AllocationSegment = {
  key: string;
  label: string;
  value: number;
  color: string;
};

const TEAL = '#0e6b5f';
const NAVY = '#24344d';
const SLATE = '#8593a5';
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
          { key: 'emis', label: 'Existing EMIs', value: Math.max(0, existingEmis), color: SLATE },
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
