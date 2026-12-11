/** Adapt validated backend figures to the existing TS view-model shapes.
 * No arithmetic happens here — only renamed fields. */

import type { LoanResult } from "./math";
import type {
  AuditFlag,
  ClauseBox,
} from "./rbi-audit";
import type { FoirZone, ShockMode, SurvivalResult } from "./survival";
import type { AuditResponse, BackendLoanResult, BackendSurvivalResult, SemanticFlag } from "./m8-types";

export function toLoanResult(value: BackendLoanResult): LoanResult {
  return {
    principal: value.principal,
    deductions: value.deductions,
    netCash: value.net_cash,
    totalPayback: value.total_payback,
    totalInterestAndFees: value.total_interest_and_fees,
    trueApr: value.true_apr,
    effectiveAnnualYield: value.effective_annual_yield,
    aprError: value.apr_error as LoanResult["aprError"],
    tenure: value.tenure,
    emi: value.emi,
    foreclosurePenalty: value.foreclosure_penalty,
  };
}

export function toSurvivalResult(value: BackendSurvivalResult): SurvivalResult {
  return {
    baseSalary: value.base_salary,
    effectiveSalary: value.effective_salary,
    salaryDelta: value.salary_delta,
    expenses: value.expenses,
    existingEmis: value.existing_emis,
    newEmi: value.new_emi,
    totalEmis: value.total_emis,
    plannedSavings: value.planned_savings,
    savingsApplied: value.savings_applied,
    includePlannedSavings: value.include_planned_savings,
    upiLeakage: value.upi_leakage,
    realWorldBufferPercent: value.real_world_buffer_percent,
    unexpectedExpense: value.unexpected_expense,
    shockMode: value.shock_mode as ShockMode,
    shockBuffer: value.shock_buffer,
    incomeMissing: value.income_missing,
    foir: value.foir,
    foirZone: value.foir_zone as FoirZone,
    foirStatusLabel: value.foir_status_label,
    affordabilityAmount: value.affordability_amount,
    plannedSurplus: value.planned_surplus,
    realWorldSurplus: value.real_world_surplus,
    shockSurplus: value.shock_surplus,
    hasNegativeSurplus: value.has_negative_surplus,
    shockBounceRisk: value.shock_bounce_risk,
  };
}

function boxOf(flag: SemanticFlag): ClauseBox | undefined {
  const box = flag.source?.box;
  if (!box) return undefined;
  return {
    page: box.page,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
  };
}

const FLAG_TITLES: Record<SemanticFlag["family"], string> = {
  bundled_insurance: "Insurance added to the loan",
  penal_charges: "Penal interest instead of penal charges",
  foreclosure_lockin: "Foreclosure charge or lock-in",
  cooling_off: "Cooling-off terms need verification",
};

/**
 * The backend explanation is a full finding, not a headline. Derive a short,
 * stable title from the rule family while leaving the explanation and every
 * other finding field untouched.
 */
export function auditFlagTitle(
  flag: Pick<SemanticFlag, "family" | "status" | "explanation">,
): string {
  if (flag.family === "bundled_insurance" && /optional/i.test(flag.explanation)) {
    return "Optional insurance added to the loan";
  }
  if (flag.family === "foreclosure_lockin" && /floating/i.test(flag.explanation)) {
    return "Foreclosure charge on a floating-rate loan";
  }
  if (flag.family === "cooling_off" && flag.status === "confirmed") {
    return "Cooling-off exit is blocked";
  }
  return FLAG_TITLES[flag.family];
}

export function toAuditFlag(flag: SemanticFlag): AuditFlag {
  return {
    id: flag.id,
    family: flag.family,
    title: auditFlagTitle(flag),
    severity: flag.severity,
    status: flag.status,
    explanation: flag.explanation,
    rupeeImpact: flag.rupee_impact,
    rupeeImpactLabel: flag.rupee_impact_label,
    clauseQuote: flag.clause_quote,
    citationId: flag.citation_id as AuditFlag["citationId"],
    detection: flag.detection,
    clauseBox: boxOf(flag),
    boxSpace: flag.source?.box?.space,
    sourceType: flag.source?.source_type,
  } as AuditFlag;
}

export function auditResponseFlags(response: AuditResponse): AuditFlag[] {
  return response.flags.map(toAuditFlag);
}
