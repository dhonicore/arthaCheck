/**
 * Honest, count-bearing summary of the loan-condition review.
 *
 * Counts come only from flags the backend actually returned. When semantic
 * clause reading was unavailable, deterministic rule-based findings are still
 * shown but labelled as such — never presented as a full clause review.
 */
import type { AuditResponse } from "./m8-types";

export type LoanConditionsState = "checked" | "partial" | "unavailable";

/** Colour intent for the status chip: safe, needs a look, or no evidence. */
export type LoanConditionsTone = "safe" | "caution" | "neutral";

export interface LoanConditionsSummary {
  state: LoanConditionsState;
  tone: LoanConditionsTone;
  count: number | null;
  /** Stable primary action label; the count lives in `statusLabel`. */
  label: string;
  /** Count-bearing line that never overstates what was checked. */
  statusLabel: string;
  /** One honest sentence about what the count covers. */
  detail: string;
  /** Risks-route verdict heading, consistent with the summary. */
  risksHeading: string;
  /** Risks-route verdict detail, consistent with the summary. */
  risksDetail: string;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function summarizeLoanConditions(audit: AuditResponse | null): LoanConditionsSummary {
  if (!audit) {
    return {
      state: "unavailable",
      tone: "neutral",
      count: null,
      label: "Review loan conditions",
      statusLabel: "No document checked",
      detail:
        "Built from the figures you entered — ask the lender these questions before you sign. Nothing here is a clearance.",
      risksHeading: "Ask about these before you sign.",
      risksDetail:
        "Built from the figures you entered — no document checked, so nothing is flagged.",
    };
  }

  const count = audit.flags.length;

  if (audit.ai_status !== "semantic_complete") {
    return {
      state: "partial",
      tone: "caution",
      count,
      label: "Review loan conditions",
      statusLabel:
        count > 0
          ? `${plural(count, "rule-based finding")}`
          : "Rule-based checks only",
      detail:
        count > 0
          ? "Clause-level reading was unavailable for this offer, so these are rule-based findings only — not a full clause review."
          : "Clause-level reading was unavailable for this offer. Rule-based checks found nothing to flag — this is not a clearance.",
      risksHeading:
        count > 0
          ? `${plural(count, "rule-based finding")} to check before you sign.`
          : "Rule-based checks found nothing to flag.",
      risksDetail:
        count > 0
          ? "Clause-level reading was unavailable, so these come from deterministic checks only — not a full clause review. Each links to the line it matched."
          : "Clause-level reading was unavailable, so this is neither a full clause review nor a clearance.",
    };
  }

  if (count === 0) {
    return {
      state: "checked",
      tone: "safe",
      count,
      label: "Review loan conditions",
      statusLabel: "No red-flag wording found",
      detail:
        "Clause checks ran and found no red-flag wording — this is not a clearance. Verify the full KFS before signing.",
      risksHeading: "No clauses flagged in the checked text.",
      risksDetail:
        "No red-flag wording was found — this is not a clearance. Verify the full KFS and fee schedule before signing.",
    };
  }

  return {
    state: "checked",
    tone: "caution",
    count,
    label: "Review loan conditions",
    statusLabel: `${plural(count, "finding")} to review`,
    detail:
      "Each finding quotes the clause it came from and is ordered by how much it can cost you.",
    risksHeading: `${plural(count, "clause")} to question before you sign.`,
    risksDetail:
      "Ordered by how much they can cost you. Each links to the exact line in your document.",
  };
}
