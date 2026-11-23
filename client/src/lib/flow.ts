/**
 * Pure presentation helpers for the Budget income-flow visualization.
 * Every number shown comes from API-provided totals/expenses; these helpers
 * only scale them for display and phrase them in plain words.
 */

export type FlowSlice = {
  key: string;
  label: string;
  amount: number;
};

/** Whole-percent share of income, guarded against zero/negative income. */
export function shareOf(amount: number, income: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(income) || income <= 0) return 0;
  return Math.round((Math.max(0, amount) / income) * 100);
}

/** Plain-words magnitude for a share percentage. */
export function sharePhrase(share: number): string {
  if (share >= 50) return 'over half';
  if (share >= 34) return 'over a third';
  if (share >= 25) return 'over a quarter';
  return 'the largest share';
}

/**
 * One-line annotation naming the largest spending slice, e.g.
 * "Rent takes 38% of income — over a third of every rupee."
 * Returns null when there is nothing to annotate.
 */
export function annotateLargestShare(
  slices: FlowSlice[],
  income: number,
): string | null {
  if (income <= 0 || slices.length === 0) return null;
  let largest = slices[0];
  for (const slice of slices) {
    if (slice.amount > largest.amount) largest = slice;
  }
  if (largest.amount <= 0) return null;
  const share = shareOf(largest.amount, income);
  return `${largest.label} takes ${share}% of income — ${sharePhrase(share)} of every rupee.`;
}

/** Bar scale so segments never overflow: income, or total committed outflow. */
export function flowScale(income: number, essentials: number, savings: number): number {
  const committed = Math.max(0, essentials) + Math.max(0, savings);
  return Math.max(income > 0 ? income : 0, committed, 1);
}
