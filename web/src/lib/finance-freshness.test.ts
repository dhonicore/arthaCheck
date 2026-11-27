import { describe, expect, it } from "vitest";
import { financeRequestKey, selectCurrentValue } from "./finance-freshness";

describe("finance freshness keys", () => {
  it("changes whenever an input changes", () => {
    const base = financeRequestKey([100_000, 5_000, 24, 5_200]);
    expect(base).not.toBe(financeRequestKey([100_000, 5_000, 24, 5_201]));
    expect(base).not.toBe(financeRequestKey([100_000, 5_001, 24, 5_200]));
    expect(base).not.toBe(financeRequestKey([100_001, 5_000, 24, 5_200]));
    expect(base).not.toBe(financeRequestKey([100_000, 5_000, 25, 5_200]));
  });

  it("shows the local result until the matching backend result arrives", () => {
    const local = { trueApr: 23.7 };
    const stale = { key: financeRequestKey([100_000, 5_000, 24, 5_200]), value: { trueApr: 18.2 } };
    const currentKey = financeRequestKey([100_000, 5_100, 24, 5_200]);

    expect(selectCurrentValue(local, stale, currentKey)).toBe(local);
  });

  it("promotes a backend result only when its key matches the current inputs", () => {
    const local = { trueApr: 23.7 };
    const currentKey = financeRequestKey([100_000, 5_000, 24, 5_200]);
    const current = { key: currentKey, value: { trueApr: 23.7 } };

    expect(selectCurrentValue(local, current, currentKey)).toBe(current.value);
    expect(selectCurrentValue(local, null, currentKey)).toBe(local);
  });
});
