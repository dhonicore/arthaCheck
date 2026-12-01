import type { AprError, LoanResult } from "./math";

export const APR_GAP_THRESHOLD = 0.05;

export interface OfferCost {
  apr: number | null;
  aprError: AprError | null;
  interestAndFees: number;
  cashReceived: number;
  costPerHundred: number | null;
}

export interface OfferComparison {
  left: OfferCost;
  right: OfferCost;
  aprGap: number | null;
  displayedAprGap: number | null;
  sameApr: boolean;
  lowerApr: "left" | "right" | null;
  samePrincipal: boolean;
  sameTenure: boolean;
  totalsComparable: boolean;
  principalGap: number;
  tenureGap: number;
  higherLabel: string | null;
  headline: string;
  costLine: string;
}

export function costPerHundred(result: LoanResult): number | null {
  if (!Number.isFinite(result.netCash) || result.netCash <= 0) return null;
  if (!Number.isFinite(result.totalInterestAndFees)) return null;
  return (result.totalInterestAndFees / result.netCash) * 100;
}

export function formatCostPerHundred(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `₹${value.toFixed(1)}`;
}

function toOfferCost(result: LoanResult): OfferCost {
  return {
    apr: result.trueApr,
    aprError: result.aprError,
    interestAndFees: result.totalInterestAndFees,
    cashReceived: result.netCash,
    costPerHundred: costPerHundred(result),
  };
}

function costPart(label: string, cost: OfferCost): string {
  return `${label} ${formatCostPerHundred(cost.costPerHundred)}`;
}

export function compareOffers(
  leftResult: LoanResult,
  rightResult: LoanResult,
  labels: { left: string; right: string } = { left: "Offer A", right: "Offer B" },
): OfferComparison {
  const left = toOfferCost(leftResult);
  const right = toOfferCost(rightResult);
  const samePrincipal = leftResult.principal === rightResult.principal;
  const sameTenure = leftResult.tenure === rightResult.tenure;
  const totalsComparable = samePrincipal && sameTenure;

  const bothKnown = left.apr !== null && right.apr !== null;
  const aprGap = bothKnown ? Math.abs((left.apr as number) - (right.apr as number)) : null;
  const displayedAprGap = bothKnown
    ? Math.abs(
        Number((left.apr as number).toFixed(1)) - Number((right.apr as number).toFixed(1)),
      )
    : null;
  const sameApr = aprGap !== null && aprGap < APR_GAP_THRESHOLD;
  let lowerApr: "left" | "right" | null = null;
  if (aprGap !== null && !sameApr) {
    lowerApr = (left.apr as number) < (right.apr as number) ? "left" : "right";
  }

  const costLine = `Interest and fees per ₹100 received: ${costPart(labels.left, left)} · ${costPart(labels.right, right)}.`;

  let headline: string;
  let higherLabel: string | null = null;
  if (aprGap === null) {
    const missing = left.apr === null ? labels.left : labels.right;
    headline = `APR is unavailable for ${missing}. Check the offer figures.`;
  } else if (sameApr) {
    headline = "Both offers cost about the same.";
  } else {
    higherLabel = lowerApr === "left" ? labels.right : labels.left;
    headline = `${higherLabel} costs ${(displayedAprGap as number).toFixed(1)} percentage points more.`;
  }

  return {
    left,
    right,
    aprGap,
    displayedAprGap,
    sameApr,
    lowerApr,
    samePrincipal,
    sameTenure,
    totalsComparable,
    principalGap: Math.abs(leftResult.principal - rightResult.principal),
    tenureGap: Math.abs(leftResult.tenure - rightResult.tenure),
    higherLabel,
    headline,
    costLine,
  };
}
