import { describe, expect, it } from "vitest";
import { calculateLoan } from "./math";
import { toApiLoanInputs } from "./loan-api";
import { toLoanResult } from "./m8-adapters";
import type { BackendLoanResult } from "./m8-types";

const OFFER = {
  principal: 100_000,
  emi: 5_000,
  tenure: 24,
  deductions: 5_200,
  foreclosurePenalty: 1_500,
};

describe("KFS Diff comparison boundary", () => {
  it("maps local camelCase inputs to the strict snake_case API shape", () => {
    expect(toApiLoanInputs(OFFER)).toEqual({
      principal: 100_000,
      emi: 5_000,
      tenure: 24,
      deductions: 5_200,
      foreclosure_penalty: 1_500,
    });
  });

  it("never sends camelCase keys or extra fields to FastAPI", () => {
    const payload = toApiLoanInputs(OFFER);
    expect(Object.keys(payload).sort()).toEqual([
      "deductions", "emi", "foreclosure_penalty", "principal", "tenure",
    ]);
    expect("foreclosurePenalty" in payload).toBe(false);
  });

  it("sends zero for omitted optional figures", () => {
    const payload = toApiLoanInputs({ principal: 100_000, emi: 5_000, tenure: 24 });
    expect(payload.deductions).toBe(0);
    expect(payload.foreclosure_penalty).toBe(0);
  });

  it("keeps local math and the returned view-model on their own shapes", () => {
    const local = calculateLoan(OFFER);
    expect(local.foreclosurePenalty).toBe(1_500);

    const backend: BackendLoanResult = {
      principal: 100_000,
      deductions: 5_200,
      net_cash: 94_800,
      total_payback: 120_000,
      total_interest_and_fees: 20_000,
      true_apr: 23.7,
      effective_annual_yield: 26.5,
      apr_error: null,
      tenure: 24,
      emi: 5_000,
      foreclosure_penalty: 1_500,
    };
    expect(toLoanResult(backend).foreclosurePenalty).toBe(local.foreclosurePenalty);
  });
});
