import { describe, expect, it } from 'vitest';
import {
  annotateLargestShare,
  flowScale,
  shareOf,
  sharePhrase,
  type FlowSlice,
} from '../../client/src/lib/flow';

function slices(): FlowSlice[] {
  return [
    { key: 'rent', label: 'Rent', amount: 15000 },
    { key: 'food', label: 'Food', amount: 9000 },
    { key: 'emi', label: 'Existing EMI', amount: 3000 },
  ];
}

describe('income share math (display scaling of API totals)', () => {
  it('computes whole-percent shares and guards bad income', () => {
    expect(shareOf(15000, 40000)).toBe(38);
    expect(shareOf(9000, 40000)).toBe(23);
    expect(shareOf(0, 40000)).toBe(0);
    expect(shareOf(15000, 0)).toBe(0);
    expect(shareOf(15000, -5)).toBe(0);
    expect(shareOf(-100, 40000)).toBe(0);
  });

  it('scales the band to committed spending when it exceeds income', () => {
    expect(flowScale(40000, 27000, 5000)).toBe(40000);
    expect(flowScale(40000, 50000, 5000)).toBe(55000);
    expect(flowScale(0, 0, 0)).toBe(1);
    expect(flowScale(0, 20000, 0)).toBe(20000);
  });
});

describe('largest-share annotation (plain words, no invented claims)', () => {
  it('names the largest category with its share', () => {
    expect(annotateLargestShare(slices(), 40000)).toBe(
      'Rent takes 38% of income — over a third of every rupee.',
    );
  });

  it('uses magnitude words at the documented thresholds', () => {
    expect(sharePhrase(50)).toBe('over half');
    expect(sharePhrase(34)).toBe('over a third');
    expect(sharePhrase(33)).toBe('over a quarter');
    expect(sharePhrase(25)).toBe('over a quarter');
    expect(sharePhrase(24)).toBe('the largest share');
  });

  it('stays silent when there is nothing to annotate', () => {
    expect(annotateLargestShare([], 40000)).toBeNull();
    expect(annotateLargestShare(slices(), 0)).toBeNull();
    expect(annotateLargestShare([{ key: 'x', label: 'Nothing', amount: 0 }], 40000)).toBeNull();
  });

  it('picks the first category on a tie', () => {
    const tied: FlowSlice[] = [
      { key: 'a', label: 'Rent', amount: 9000 },
      { key: 'b', label: 'Food', amount: 9000 },
    ];
    expect(annotateLargestShare(tied, 40000)).toContain('Rent takes');
  });
});
