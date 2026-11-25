/**
 * Fictional sample figures. They travel through the same deterministic math
 * as user-entered values and must always be labelled "Sample".
 */
export const SAMPLE_OFFER = {
  principal: 100_000,
  emi: 5_000,
  tenure: 24,
  deductions: 5_200,
  advertisedRate: 12.5,
} as const;

export const SAMPLE_OFFER_B = {
  principal: 125_000,
  emi: 5_800,
  tenure: 30,
  deductions: 0,
  advertisedRate: 13.9,
} as const;

export const SAMPLE_LABEL = "Sample";
