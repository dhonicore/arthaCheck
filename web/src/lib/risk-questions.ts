/**
 * Risks-route helpers: deterministic ordering and numbers-only prompts.
 *
 * Ordering mirrors the reference verdict ("ordered by how much they can cost
 * you"): confirmed concerns first, then larger quantified impacts, with
 * unquantified items last. Ties keep backend order (stable).
 *
 * General checks are deliberately non-alleging: they ask whether a term
 * exists instead of claiming it does, so numbers-only borrowers get useful
 * lender questions without fabricated findings.
 */
import { formatINR } from "./math";
import type { AuditFlag } from "./rbi-audit";

export function sortFlagsByCost(flags: AuditFlag[]): AuditFlag[] {
  return [...flags].sort((a, b) => {
    const aConfirmed = a.status === "confirmed" ? 0 : 1;
    const bConfirmed = b.status === "confirmed" ? 0 : 1;
    if (aConfirmed !== bConfirmed) return aConfirmed - bConfirmed;
    const aImpact = a.rupeeImpact ?? -1;
    const bImpact = b.rupeeImpact ?? -1;
    if (aImpact !== bImpact) return bImpact - aImpact;
    return 0;
  });
}

export interface GeneralLenderCheck {
  id: string;
  title: string;
  explainer: string;
  question: string;
}

/**
 * Lender questions that need no extracted findings. Every question asks the
 * lender to confirm or deny in writing; none asserts a charge, violation or
 * policy exists.
 */
export function buildGeneralLenderChecks(input: {
  deductions: number | null;
  emi: number;
}): GeneralLenderCheck[] {
  const checks: GeneralLenderCheck[] = [];
  if (input.deductions !== null && input.deductions > 0) {
    checks.push({
      id: "upfront-fees",
      title: "Upfront deductions",
      explainer: `${formatINR(input.deductions)} is taken before any money reaches you. Ask for a full itemisation.`,
      question: `The offer shows ${formatINR(input.deductions)} in upfront deductions. Could you please itemise every fee in writing and confirm which ones can be removed or reduced?`,
    });
  }
  checks.push({
    id: "prepayment-terms",
    title: "Prepayment and lock-in",
    explainer: "Closing early can cost extra. Ask for the exact terms before you sign.",
    question: `My EMI is ${formatINR(input.emi)}. Please confirm in writing whether any prepayment charge or lock-in period applies to this loan, and the exact rate type.`,
  });
  checks.push({
    id: "cooling-off",
    title: "Cooling-off exit",
    explainer: "Most loans include a penalty-free window after signing. Get it in writing.",
    question:
      "Please confirm the cooling-off exit window and the exact penalty-free terms in writing before I sign.",
  });
  return checks;
}

/**
 * WhatsApp-ready message for one lender question. The intro line reuses only
 * carried session figures; the question itself never alleges anything.
 */
export function lenderMessageFor(
  loan: { principal: number | null; tenure: number | null; emi: number },
  question: string,
): string {
  const intro =
    `Hello, I am reviewing the loan offer of ` +
    (loan.principal !== null && loan.principal > 0 ? formatINR(loan.principal) : "this loan") +
    (loan.tenure !== null && loan.tenure > 0 ? ` over ${loan.tenure} months` : "") +
    `, with an EMI of ${formatINR(loan.emi)}.`;
  return `${intro} ${question} Please send a revised KFS reflecting any changes. Thank you.`;
}
