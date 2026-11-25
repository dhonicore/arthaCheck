/** Deterministic helpers for the M6 exit modules. No financial claim is inferred. */

import { formatINR } from "./math";
import type { FoirZone } from "./survival";

export const SAVE_INSTEAD_LIMIT = 100_000;

/** Months of saving the same EMI needed to buy the purchase without interest. */
export function monthsToSaveForPurchase(principal: number | null, emi: number): number | null {
  if (principal === null || !Number.isFinite(principal) || principal <= 0) return null;
  if (!Number.isFinite(emi) || emi <= 0) return null;
  return Math.max(1, Math.ceil(principal / emi));
}

export function shouldShowSaveInstead(principal: number | null): boolean {
  return principal !== null && Number.isFinite(principal) && principal > 0 && principal < SAVE_INSTEAD_LIMIT;
}

export interface ShareData {
  cashInHand: string;
  totalInterest: string;
  safetyRating: string;
}

export interface ShareInput {
  netCash: number | null;
  totalInterestAndFees: number | null;
  foirZone: FoirZone;
  shockBounceRisk: boolean;
  incomeMissing?: boolean;
}

function moneyOrDash(value: number | null): string {
  return value !== null && Number.isFinite(value) && value >= 0 ? formatINR(Math.round(value)) : "—";
}

/**
 * Salary is deliberately not an input. The returned object is the only data
 * the share-card renderer receives, so exact salary cannot leak into an image.
 */
export function buildShareData(input: ShareInput): ShareData {
  const zoneLabel =
    input.incomeMissing || input.foirZone === "danger"
      ? "High EMI bounce risk"
      : input.foirZone === "caution"
        ? "Tight FOIR buffer"
        : "Safe FOIR zone";
  return {
    cashInHand: moneyOrDash(input.netCash),
    totalInterest: moneyOrDash(input.totalInterestAndFees),
    safetyRating: `${zoneLabel}${input.shockBounceRisk ? " · shock shortfall" : ""}`,
  };
}

export function sharePlainText(data: ShareData): string {
  return [
    "My ArthaCheck verdict (simulation, not a credit score or offer)",
    `Cash in Hand: ${data.cashInHand}`,
    `Total Interest: ${data.totalInterest}`,
    `Safety Rating: ${data.safetyRating}`,
  ].join("\n");
}
