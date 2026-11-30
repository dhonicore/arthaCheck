/**
 * M6 lender questions + WhatsApp negotiation copy. Triggers come only from
 * figures and audit findings actually carried from Screen 1 — no generic
 * "fees may be waived" claim is shown when nothing in the loan supports it.
 *
 * buildLenderQuestions is the single source of truth: the WhatsApp message
 * joins the same questions, and the downloadable audit report lists them.
 * Every question uses only verified figures and finding metadata; confirmed
 * findings ("the KFS states …") are worded apart from potential concerns
 * ("the KFS appears to …"), and rupee figures appear only when extracted.
 */

import { formatINR } from "./math";
import type { FlagFamily } from "./rbi-audit";

/** A finding plus the optional evidence the audit actually extracted. */
export interface LenderQuestionFinding {
  family: FlagFamily;
  status: "potential" | "confirmed";
  rupeeImpact?: number | null;
  clauseQuote?: string | null;
}

export interface NegotiationInput {
  findings: LenderQuestionFinding[];
  principal: number | null;
  emi: number;
  tenure: number | null;
  deductions: number | null;
  insurancePremium: number | null;
}

export interface LenderQuestion {
  family: FlagFamily | "upfront_fees";
  status: "potential" | "confirmed";
  question: string;
}

function positive(value: number | null | undefined): number | null {
  return value !== null && value !== undefined && Number.isFinite(value) && value > 0 ? value : null;
}

function findingFor(findings: LenderQuestionFinding[], family: FlagFamily): LenderQuestionFinding | undefined {
  return findings.find((finding) => finding.family === family);
}

export interface NegotiationDetails {
  hasFees: boolean;
  hasInsurance: boolean;
  hasCoolingOff: boolean;
  coolingOffConfirmed: boolean;
  /** Exact figure from the KFS audit, or null when not extracted. */
  insuranceFigure: number | null;
  hasPenalCharges: boolean;
  penalChargesConfirmed: boolean;
  /** Estimated one-EMI impact, or null when the audit did not quantify it. */
  penalFigure: number | null;
  hasForeclosureLockin: boolean;
  foreclosureLockinConfirmed: boolean;
  /** Disclosed charge on the sanctioned amount, or null when not quantified. */
  foreclosureFigure: number | null;
}

export function detectNegotiationTriggers(input: NegotiationInput): NegotiationDetails {
  const hasInsurance = input.findings.some((f) => f.family === "bundled_insurance");
  const cooling = findingFor(input.findings, "cooling_off");
  const penal = findingFor(input.findings, "penal_charges");
  const foreclosure = findingFor(input.findings, "foreclosure_lockin");
  return {
    hasFees: input.deductions !== null && input.deductions > 0,
    hasInsurance,
    hasCoolingOff: Boolean(cooling),
    coolingOffConfirmed: cooling?.status === "confirmed",
    insuranceFigure: hasInsurance ? input.insurancePremium : null,
    hasPenalCharges: Boolean(penal),
    penalChargesConfirmed: penal?.status === "confirmed",
    penalFigure: penal ? positive(penal.rupeeImpact ?? null) : null,
    hasForeclosureLockin: Boolean(foreclosure),
    foreclosureLockinConfirmed: foreclosure?.status === "confirmed",
    foreclosureFigure: foreclosure ? positive(foreclosure.rupeeImpact ?? null) : null,
  };
}

/**
 * One deterministic question per trigger, in a fixed severity order. Never
 * invents charges, violations or policies: every figure comes from the
 * input, every family claim comes from an actual finding, and duplicates
 * collapse to a single question.
 */
export function buildLenderQuestions(input: NegotiationInput): LenderQuestion[] {
  const triggers = detectNegotiationTriggers(input);
  const questions: LenderQuestion[] = [];

  if (triggers.hasFees && input.deductions !== null) {
    questions.push({
      family: "upfront_fees",
      // The question quotes the user's own carried total and alleges no
      // violation, so it is grounded regardless of extraction confidence.
      status: "confirmed",
      question: `The KFS shows ${formatINR(input.deductions)} in upfront deductions. Could you please itemise every fee and confirm in writing which ones can be removed or reduced?`,
    });
  }
  if (triggers.hasInsurance) {
    questions.push({
      family: "bundled_insurance",
      status: "potential",
      question:
        triggers.insuranceFigure !== null && triggers.insuranceFigure > 0
          ? `It also lists ${formatINR(triggers.insuranceFigure)} of insurance. Please confirm whether this cover is optional and remove it if I do not want it.`
          : "It also lists an insurance charge. Please confirm whether this cover is optional and remove it if I do not want it.",
    });
  }
  if (triggers.hasPenalCharges) {
    questions.push({
      family: "penal_charges",
      status: triggers.penalChargesConfirmed ? "confirmed" : "potential",
      question: triggers.penalChargesConfirmed
        ? `The KFS states penal interest on overdue EMIs${triggers.penalFigure !== null ? ` (about ${formatINR(triggers.penalFigure)} on one overdue EMI)` : ""}. RBI requires default penalties to be penal charges, not extra interest added to the rate. Please confirm in writing that no penal interest will be charged or capitalised.`
        : "The KFS appears to mention penal interest on overdue EMIs. Please confirm in writing whether any default penalty applies, and that it is charged as a penal charge rather than extra interest.",
    });
  }
  if (triggers.hasForeclosureLockin) {
    questions.push({
      family: "foreclosure_lockin",
      status: triggers.foreclosureLockinConfirmed ? "confirmed" : "potential",
      question: triggers.foreclosureLockinConfirmed
        ? `The KFS states a foreclosure or lock-in clause${triggers.foreclosureFigure !== null ? ` (about ${formatINR(triggers.foreclosureFigure)} as a charge on the sanctioned amount)` : ""}. RBI bars prepayment charges and lock-in on floating-rate individual loans for non-business purposes. Please confirm the rate type in writing and that no foreclosure charge or lock-in applies to this loan.`
        : "The KFS appears to include a foreclosure or lock-in clause. Please confirm the rate type in writing and whether any foreclosure charge or lock-in period applies.",
    });
  }
  if (triggers.hasCoolingOff) {
    questions.push({
      family: "cooling_off",
      status: triggers.coolingOffConfirmed ? "confirmed" : "potential",
      question: triggers.coolingOffConfirmed
        ? "The KFS wording I was given appears to block a cooling-off exit. Please confirm the penalty-free exit window in writing before I sign."
        : "Please confirm the cooling-off exit window and the exact penalty-free terms in writing before I sign.",
    });
  }

  const seen = new Set<string>();
  return questions.filter((item) => {
    if (seen.has(item.question)) return false;
    seen.add(item.question);
    return true;
  });
}

export function buildNegotiationMessage(input: NegotiationInput): string | null {
  const questions = buildLenderQuestions(input);
  if (questions.length === 0) return null;

  const parts = [
    `Hello, I am reviewing the loan offer of ${
      input.principal !== null && input.principal > 0 ? formatINR(input.principal) : "this loan"
    }` +
      (input.tenure !== null && input.tenure > 0 ? ` over ${input.tenure} months` : "") +
      `, with an EMI of ${formatINR(input.emi)}.`,
    ...questions.map((item) => item.question),
  ];

  parts.push("Please send a revised KFS reflecting any changes. Thank you.");
  return parts.join(" ");
}

export function whatsappHref(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
