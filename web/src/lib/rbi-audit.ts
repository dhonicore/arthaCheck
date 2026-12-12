import { formatINR } from "./math";
import { SAMPLE_KFS_CLAUSE_BOXES } from "./sample-kfs";
import type { RbiCitationId } from "./rbi-citations";

export type AuditSeverity = "amber" | "danger";
export type AuditStatus = "potential" | "confirmed";
export type FlagFamily =
  | "bundled_insurance"
  | "penal_charges"
  | "foreclosure_lockin"
  | "cooling_off";
export type CheckId =
  | "quote_validity"
  | "cooling_off_disclosure"
  | "unstated_charges"
  | "apr_reconciliation"
  | "flat_rate_pattern"
  | "repayment_structure";
export type CheckStatus =
  | "pass"
  | "potential"
  | "confirmed"
  | "insufficient_info"
  | "not_applicable"
  | "outside_scope";

export interface ClauseBox {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AuditFlag {
  id: string;
  family: FlagFamily;
  title: string;
  severity: AuditSeverity;
  status: AuditStatus;
  explanation: string;
  rupeeImpact: number | null;
  rupeeImpactLabel: string;
  clauseQuote: string;
  citationId: RbiCitationId;
  detection: "clause_text_match" | "gemini_semantic";
  clauseBox?: ClauseBox;
  /** Normalised image boxes are approximate; PDF-point boxes are precise. */
  boxSpace?: "pdf_points" | "normalized";
  sourceType?: "digital_pdf_text" | "pasted_text" | "redacted_image";
}

export interface HardcodedCheck {
  id: CheckId;
  label: string;
  status: CheckStatus;
  detail: string;
  citationId: RbiCitationId;
}

export interface AuditContext {
  principal: number;
  emi: number;
  sourceLabel: string;
  /** Whole months; needed for the tenor-dependent KFS validity rule. */
  tenure?: number;
}

export interface KfsAudit {
  flags: AuditFlag[];
  checks: HardcodedCheck[];
  sourceLabel: string;
}

const MONEY = /(?:Rs\.?|₹)\s*([\d,]+(?:\.\d+)?)/i;
const RATE = /([\d.]+)\s*%(?:\s*p\.?a\.?)?/i;
const WORKING_DAYS = /(?:valid(?:ity)?[^\n]*?)(\d+)\s+working days?/i;

const FAMILY_BOX: Record<FlagFamily, ClauseBox | undefined> = {
  bundled_insurance: SAMPLE_KFS_CLAUSE_BOXES.insurance,
  penal_charges: SAMPLE_KFS_CLAUSE_BOXES.penalCharges,
  foreclosure_lockin: SAMPLE_KFS_CLAUSE_BOXES.foreclosure,
  cooling_off: SAMPLE_KFS_CLAUSE_BOXES.coolingOff,
};

function findLine(text: string, pattern: RegExp): string | null {
  const line = text.split(/\r?\n/).find((candidate) => pattern.test(candidate));
  return line?.trim() ?? null;
}

function amount(text: string): number | null {
  const match = MONEY.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

function annualRate(text: string): number | null {
  const match = RATE.exec(text);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function impact(amountValue: number | null, label: string): Pick<AuditFlag, "rupeeImpact" | "rupeeImpactLabel"> {
  return {
    rupeeImpact: amountValue,
    rupeeImpactLabel: amountValue === null ? label : `${formatINR(amountValue)} ${label}`,
  };
}

function makeFlag(
  family: FlagFamily,
  line: string,
  severity: AuditSeverity,
  status: AuditStatus,
  title: string,
  explanation: string,
  rupeeImpact: number | null,
  impactLabel: string,
  citationId: RbiCitationId,
): AuditFlag {
  return {
    id: family,
    family,
    title,
    severity,
    status,
    explanation,
    ...impact(rupeeImpact, impactLabel),
    clauseQuote: line,
    citationId,
    detection: "clause_text_match",
    clauseBox: FAMILY_BOX[family],
  };
}

export function auditKfsText(text: string, context: AuditContext): KfsAudit {
  const normalized = text.replace(/\r/g, "");
  const flags: AuditFlag[] = [];

  const insuranceLine = findLine(normalized, /insurance/i);
  if (insuranceLine) {
    const premium = amount(insuranceLine);
    flags.push(
      makeFlag(
        "bundled_insurance",
        insuranceLine,
        "amber",
        "potential",
        "Insurance charge on the loan",
        "The clause adds an insurance charge to the loan. Check whether it is optional and included in APR before accepting.",
        premium,
        "quoted insurance premium",
        "kfsInsurance",
      ),
    );
  }

  const penalLine = findLine(normalized, /penal interest|penal rate|additional interest/i);
  if (penalLine) {
    const rate = annualRate(penalLine);
    const monthlyImpact = rate === null ? null : Math.round((context.emi * rate) / 100 / 12);
    flags.push(
      makeFlag(
        "penal_charges",
        penalLine,
        "danger",
        "potential",
        "Penal interest instead of penal charges",
        "RBI says a default penalty must be a penal charge, not extra interest added to the rate and capitalised.",
        monthlyImpact,
        monthlyImpact === null
          ? "rate quoted on overdue EMI"
          : `estimated for one overdue EMI of ${formatINR(context.emi)}`,
        "penalCharges",
      ),
    );
  }

  const foreclosureLine = findLine(
    normalized,
    /foreclosure charge|pre-?payment penalty|lock-?in period/i,
  );
  if (foreclosureLine) {
    const rate = annualRate(foreclosureLine) ?? amount(foreclosureLine);
    const charge = /%/.test(foreclosureLine) && rate !== null ? (context.principal * rate) / 100 : rate;
    const floating = /floating/i.test(normalized);
    flags.push(
      makeFlag(
        "foreclosure_lockin",
        foreclosureLine,
        floating ? "danger" : "amber",
        "potential",
        floating ? "Foreclosure charge on a floating-rate loan" : "Foreclosure or lock-in clause",
        floating
          ? "RBI directions bar prepayment charges and minimum lock-in on floating-rate individual loans for non-business purposes. Confirm borrower type, loan purpose and RE category against the KFS."
          : "Check the rate type and KFS disclosure before accepting this foreclosure charge.",
        charge === null ? null : Math.round(charge),
        "disclosed charge on the sanctioned amount",
        "prePaymentCharges",
      ),
    );
  }

  const coolingLine = findLine(normalized, /cannot be cancelled|no cooling|non-?cancellable/i);
  if (coolingLine) {
    const blocked = /cannot be cancelled|no cooling|non-?cancellable/i.test(coolingLine);
    flags.push(
      makeFlag(
        "cooling_off",
        coolingLine,
        blocked ? "danger" : "amber",
        "potential",
        blocked ? "Cooling-off exit is blocked" : "Cooling-off disclosure to verify",
        blocked
          ? "RBI Digital Lending Directions require an explicit penalty-free exit option during the initial cooling-off period (minimum one day, Board-determined; reasonable disclosed one-time processing fee may be retained)."
          : "Confirm the lender's cooling-off period and penalty-free exit terms in the KFS.",
        context.emi,
        "one EMI at risk if the exit is blocked",
        "digitalLendingCoolingOff",
      ),
    );
  }

  const familyPriority: FlagFamily[] = [
    "penal_charges",
    "foreclosure_lockin",
    "cooling_off",
    "bundled_insurance",
  ];
  flags.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === "danger" ? -1 : 1;
    if (a.status !== b.status) return a.status === "confirmed" ? -1 : 1;
    return familyPriority.indexOf(a.family) - familyPriority.indexOf(b.family);
  });

  const checks: HardcodedCheck[] = [];
  const validityMatch = WORKING_DAYS.exec(normalized);
  const validityDays = validityMatch ? Number(validityMatch[1]) : null;
  const requiredDays =
    context.tenure === undefined ? null : context.tenure >= 1 ? 3 : 1;
  checks.push({
    id: "quote_validity",
    label: "Quote validity for this tenor",
    status:
      validityDays === null || requiredDays === null
        ? "insufficient_info"
        : validityDays < requiredDays
          ? "confirmed"
          : "pass",
    detail:
      validityDays === null
        ? "No quote-validity period was found. Verify the KFS proposal date and validity; this is not evidence of compliance."
        : requiredDays === null
          ? `The offer states ${validityDays} working days. The minimum depends on tenor (3 days for 7 days or more, 1 day for shorter tenors); tenor was not available.`
          : validityDays < requiredDays
            ? `The offer states ${validityDays} working days; the applicable minimum is ${requiredDays} for this tenor.`
            : `The offer states ${validityDays} working days, meeting the ${requiredDays}-working-day minimum for this tenor.`,
    citationId: "kfsValidity",
  });

  const coolingDisclosed = /cooling-?off|look-?up period/i.test(normalized);
  checks.push({
    id: "cooling_off_disclosure",
    label: "Cooling-off window disclosure",
    status: blockedCooling(normalized)
      ? "confirmed"
      : !coolingDisclosed
        ? "insufficient_info"
        : "potential",
    detail: blockedCooling(normalized)
      ? "The text removes the cooling-off exit. RBI requires an explicit penalty-free exit option."
      : !coolingDisclosed
        ? "No cooling-off wording was found in the text. Check the KFS for the exit window."
        : "A cooling-off reference was found; confirm the exact period in the KFS.",
    citationId: "digitalLendingCoolingOff",
  });

  const unstated = /may be levied|at the lender's discretion|other charges as per|not mentioned in (?:this|the) kfs/i.test(
    normalized,
  );
  checks.push({
    id: "unstated_charges",
    label: "No unstated charges",
    status: unstated ? "confirmed" : "insufficient_info",
    detail: unstated
      ? "The text allows charges beyond the disclosed KFS. RBI says undeclared charges cannot be levied without explicit consent."
      : "No explicit undeclared-charge wording was found. Verify the full fee schedule in the KFS.",
    citationId: "kfsUnstatedCharges",
  });

  return { flags: flags.slice(0, 4), checks, sourceLabel: context.sourceLabel };
}

function blockedCooling(text: string): boolean {
  return /cannot be cancelled|no cooling|non-?cancellable/i.test(text);
}
