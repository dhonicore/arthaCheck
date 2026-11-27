/** Boundary adapter: the local TS engine uses camelCase, the FastAPI schema
 * is strict and uses snake_case. Keep the two representations separate so the
 * backend never receives an extra field. No arithmetic happens here. */

import type { LoanInputs } from "./math";

export interface ApiLoanPayload {
  principal: number;
  emi: number;
  tenure: number;
  deductions: number;
  foreclosure_penalty: number;
}

export function toApiLoanInputs(inputs: LoanInputs): ApiLoanPayload {
  return {
    principal: inputs.principal,
    emi: inputs.emi,
    tenure: inputs.tenure,
    deductions: inputs.deductions ?? 0,
    foreclosure_penalty: inputs.foreclosurePenalty ?? 0,
  };
}
