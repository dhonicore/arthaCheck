/**
 * M6 WhatsApp negotiation copy. Triggers come only from figures and audit
 * findings actually carried from Screen 1 — no generic "fees may be waived"
 * claim is shown when nothing in the loan supports it.
 */

import { formatINR } from "./math";
import type { AuditFinding } from "./routes";

export interface NegotiationInput {
  findings: AuditFinding[];
  principal: number | null;
  emi: number;
  tenure: number | null;
  deductions: number | null;
  insurancePremium: number | null;
}

export interface NegotiationDetails {
  hasFees: boolean;
  hasInsurance: boolean;
  hasCoolingOff: boolean;
  coolingOffConfirmed: boolean;
  /** Exact figure from the KFS audit, or null when not extracted. */
  insuranceFigure: number | null;
}

export function detectNegotiationTriggers(input: NegotiationInput): NegotiationDetails {
  const hasInsurance = input.findings.some((f) => f.family === "bundled_insurance");
  const cooling = input.findings.find((f) => f.family === "cooling_off");
  return {
    hasFees: input.deductions !== null && input.deductions > 0,
    hasInsurance,
    hasCoolingOff: Boolean(cooling),
    coolingOffConfirmed: cooling?.status === "confirmed",
    insuranceFigure: hasInsurance ? input.insurancePremium : null,
  };
}

export function buildNegotiationMessage(input: NegotiationInput): string | null {
  const triggers = detectNegotiationTriggers(input);
  if (!triggers.hasFees && !triggers.hasInsurance && !triggers.hasCoolingOff) return null;

  const parts = [
    `Hello, I am reviewing the loan offer of ${
      input.principal !== null && input.principal > 0 ? formatINR(input.principal) : "this loan"
    }` +
      (input.tenure !== null && input.tenure > 0 ? ` over ${input.tenure} months` : "") +
      `, with an EMI of ${formatINR(input.emi)}.`,
  ];

  if (triggers.hasFees && input.deductions !== null) {
    parts.push(
      `The KFS shows ${formatINR(input.deductions)} in upfront deductions. Could you please itemise every fee and confirm in writing which ones can be removed or reduced?`,
    );
  }
  if (triggers.hasInsurance) {
    parts.push(
      triggers.insuranceFigure !== null && triggers.insuranceFigure > 0
        ? `It also lists ${formatINR(triggers.insuranceFigure)} of insurance. Please confirm whether this cover is optional and remove it if I do not want it.`
        : "It also lists an insurance charge. Please confirm whether this cover is optional and remove it if I do not want it.",
    );
  }
  if (triggers.hasCoolingOff) {
    parts.push(
      triggers.coolingOffConfirmed
        ? "The KFS wording I was given appears to block a cooling-off exit. Please confirm the penalty-free exit window in writing before I sign."
        : "Please confirm the cooling-off exit window and the exact penalty-free terms in writing before I sign.",
    );
  }

  parts.push("Please send a revised KFS reflecting any changes. Thank you.");
  return parts.join(" ");
}

export function whatsappHref(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
