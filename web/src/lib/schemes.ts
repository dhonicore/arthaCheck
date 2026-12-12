/**
 * M6 government-credit comparison.
 *
 * Guardrails:
 * - Every published fact below is tied to an official URL checked on 2026-11-25.
 * - No scheme-wide lending rate is invented. Where a benefit is published
 *   (7% interest subsidy, 4% interest subsidy, 15% margin money), the rupee
 *   comparison uses the loan's own True APR as a *disclosed common reference
 *   rate* and labels the result as illustrative, never as an offered rate or
 *   an eligibility decision.
 * - The UI always says "worth checking" / "official conditions to verify",
 *   never "eligible", "approved" or "you qualify".
 */

export type SchemeId = "pm_mudra" | "pmegp" | "pm_svanidhi" | "pmay_u2";
export type LoanPurpose = "business" | "vending" | "home" | "personal";
export type YesNo = "yes" | "no";
export type SchemeStatus = "worth_checking" | "check_conditions" | "not_for_this_purpose";
export type SchemeArea = "urban" | "rural" | "not_sure";

export const LOAN_PURPOSE_OPTIONS: readonly { id: LoanPurpose; label: string }[] = [
  { id: "business", label: "Business / Shop" },
  { id: "vending", label: "Street Vending" },
  { id: "home", label: "Home Repair" },
  { id: "personal", label: "Personal" },
] as const;

export interface SchemeFact {
  id: SchemeId;
  name: string;
  purposes: readonly LoanPurpose[];
  /** Published benefits only. Never a guessed lender rate. */
  benefit:
    | { kind: "none" }
    | { kind: "rate_subsidy"; points: number; label: string }
    | { kind: "principal_subsidy"; share: number; label: string };
  /** Official rupee ceiling used only to keep the comparison like-for-like. */
  comparisonCap: number | null;
  verifiedFacts: readonly string[];
  documentToVerify: string;
  officialUrl: string;
  sourceLabel: string;
}

export const SOURCE_CHECKED_ON = "2026-11-25";

export const GOVERNMENT_SCHEMES: readonly SchemeFact[] = [
  {
    id: "pm_mudra",
    name: "PM Mudra (PMMY)",
    purposes: ["business"],
    benefit: { kind: "none" },
    comparisonCap: 1_000_000,
    verifiedFacts: [
      "MUDRA refinances banks, NBFCs and MFIs; it does not lend directly to borrowers.",
      "Official cover: loans up to ₹10 lakh for non-corporate, non-farm micro enterprises (₹20 lakh under Tarun Plus after successful repayment of a Tarun loan).",
      "The lending institution sets the interest rate; MUDRA publishes no scheme-wide EMI or rate.",
    ],
    documentToVerify: "A bank/NBFC/MFI quote and the activity details for a non-farm micro enterprise.",
    officialUrl: "https://www.mudra.org.in/offerings",
    sourceLabel: "MUDRA official offerings page",
  },
  {
    id: "pmegp",
    name: "PMEGP",
    purposes: ["business"],
    benefit: {
      kind: "principal_subsidy",
      share: 0.15,
      label: "15% general-category margin money (urban) of project cost",
    },
    comparisonCap: 2_500_000,
    verifiedFacts: [
      "KVIC FAQ: general-category margin-money subsidy is 15% of project cost in urban areas and 25% in rural areas.",
      "Maximum project cost is ₹25 lakh in manufacturing and ₹10 lakh in the service sector.",
      "Assistance is for new units only; an VIII-standard pass is required above ₹10 lakh manufacturing / ₹5 lakh service project cost.",
    ],
    documentToVerify: "A new viable project report, Udyam registration and the implementing-agency (KVIC/KVIB/DIC) decision.",
    officialUrl: "https://www.kviconline.gov.in/pmegpeportal/jsp/SchemeFaqApplicant.html",
    sourceLabel: "KVIC PMEGP official FAQ",
  },
  {
    id: "pm_svanidhi",
    name: "PM SVANidhi",
    purposes: ["vending"],
    benefit: {
      kind: "rate_subsidy",
      points: 7,
      label: "7% p.a. interest subsidy on timely repayment",
    },
    comparisonCap: 15_000,
    verifiedFacts: [
      "MoHUA's official portal offers collateral-free working-capital tranches of ₹15,000, ₹25,000 and ₹50,000.",
      "Official lender product sheets state a 7% p.a. interest subsidy on timely repayment; the lender's underlying rate still applies.",
      "The scheme is available only in notified States/UTs and needs a vendor survey entry or Letter of Recommendation.",
    ],
    documentToVerify: "A Certificate of Vending / Letter of Recommendation and a notified State/UT.",
    officialUrl: "https://pmsvanidhi.mohua.gov.in/",
    sourceLabel: "MoHUA PM SVANidhi official portal",
  },
  {
    id: "pmay_u2",
    name: "PMAY-U 2.0 (ISS)",
    purposes: ["home"],
    benefit: {
      kind: "rate_subsidy",
      points: 4,
      label: "4% p.a. interest subsidy on eligible housing loans",
    },
    comparisonCap: 2_500_000,
    verifiedFacts: [
      "Official PMAY-U 2.0 guidelines: Interest Subsidy Scheme gives 4% p.a. on housing loans up to ₹25 lakh.",
      "Household income must be up to ₹9 lakh and house value up to ₹35 lakh; maximum benefit is ₹1.80 lakh release / ₹1.50 lakh NPV.",
      "PMAY-U is for acquisition/construction/enhancement of a house; routine repairs alone are not a stated purpose.",
    ],
    documentToVerify: "Income self-certificate, housing-loan sanction and property/carpet-area details.",
    officialUrl: "https://pmay-urban.gov.in/uploads/guidelines/Operational-Guidelines-of-PMAY-U-2.pdf",
    sourceLabel: "MoHUA PMAY-U 2.0 official guidelines",
  },
] as const;

/** Deterministic EMI for an annual nominal rate; 0% rate amortises evenly. */
export function emiForRate(principal: number, annualPercent: number, months: number): number | null {
  if (!Number.isFinite(principal) || principal <= 0) return null;
  if (!Number.isFinite(months) || months <= 0) return null;
  if (!Number.isFinite(annualPercent) || annualPercent < 0) return null;

  const monthlyRate = annualPercent / 100 / 12;
  // Below 1e-12 the annuity denominator underflows to zero; use the 0% limit.
  const emi =
    monthlyRate < 1e-12
      ? principal / months
      : (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
  return Number.isFinite(emi) ? Math.round(emi) : null;
}

export interface SchemeComparisonInput {
  principal: number | null;
  tenure: number | null;
  /** This loan's True APR, used only as a disclosed reference rate. */
  apr: number | null;
  purpose: LoanPurpose;
  newActivity: YesNo;
  hasOfficialDocument: YesNo;
  /** Household income in rupees; used only for published scheme ceilings. */
  annualIncome?: number | null;
  area?: SchemeArea;
}

export interface SchemeComparisonRow {
  scheme: SchemeFact;
  status: SchemeStatus;
  statusLabel: string;
  reason: string;
  /** EMI on the capped comparison amount at the published benefit. */
  referenceEmi: number | null;
  /** Exact rupee difference at the same disclosed reference rate. */
  monthlySaving: number | null;
  assumption: string | null;
}

function benefitFor(scheme: SchemeFact, input: SchemeComparisonInput): SchemeFact["benefit"] {
  if (scheme.id === "pmegp" && input.area === "rural") {
    return {
      kind: "principal_subsidy",
      share: 0.25,
      label: "25% general-category margin money (rural) of project cost",
    };
  }
  return scheme.benefit;
}

function applicability(
  scheme: SchemeFact,
  input: SchemeComparisonInput,
): { status: SchemeStatus; reason: string } {
  if (!scheme.purposes.includes(input.purpose)) {
    return {
      status: "not_for_this_purpose",
      reason:
        input.purpose === "personal"
          ? "No government credit scheme in this comparison is for an unrestricted personal loan."
          : `Published purpose does not match ${input.purpose === "home" ? "home repair" : "this business"}.`,
    };
  }
  if (input.hasOfficialDocument === "no") {
    return { status: "check_conditions", reason: `Verify first: ${scheme.documentToVerify}` };
  }
  if (scheme.id === "pmegp" && input.newActivity === "no") {
    return {
      status: "check_conditions",
      reason: "PMEGP guidance is for new units; existing subsidy-availed units are excluded.",
    };
  }
  if (scheme.id === "pmay_u2" && input.annualIncome != null && input.annualIncome > 900_000) {
    return {
      status: "check_conditions",
      reason:
        "Published PMAY-U 2.0 household income ceiling is ₹9 lakh; verify the current guideline before applying.",
    };
  }
  if (scheme.id === "pmay_u2" && input.annualIncome == null) {
    return {
      status: "check_conditions",
      reason:
        "PMAY-U 2.0 has a ₹9 lakh household-income ceiling; confirm your income band in the official guidelines.",
    };
  }
  if (scheme.id === "pm_svanidhi" && input.area === "rural") {
    return {
      status: "check_conditions",
      reason:
        "PM SVANidhi is administered through notified urban local bodies; verify that your location is covered.",
    };
  }
  return {
    status: "worth_checking",
    reason: "Published purpose matches. Official documents and lender decision still decide any outcome.",
  };
}

export function compareSchemes(input: SchemeComparisonInput): SchemeComparisonRow[] {
  const principal = input.principal !== null && Number.isFinite(input.principal) && input.principal > 0
    ? input.principal
    : null;
  const months = input.tenure !== null && Number.isFinite(input.tenure) && input.tenure > 0
    ? Math.round(input.tenure)
    : null;
  const referenceRate =
    input.apr !== null && Number.isFinite(input.apr) && input.apr > 0 ? input.apr : null;

  return GOVERNMENT_SCHEMES.map((scheme) => {
    const { status, reason } = applicability(scheme, input);
    const benefit = benefitFor(scheme, input);
    const cap = scheme.comparisonCap ?? Number.MAX_SAFE_INTEGER;
    const comparisonPrincipal = principal === null ? null : Math.min(principal, cap);

    let referenceEmi: number | null = null;
    let monthlySaving: number | null = null;
    let assumption: string | null = null;

    if (status === "not_for_this_purpose" || comparisonPrincipal === null || months === null || referenceRate === null) {
      return {
        scheme,
        status,
        statusLabel:
          status === "not_for_this_purpose"
            ? "Not for this purpose"
            : status === "check_conditions"
              ? "Official conditions to verify"
              : "Worth checking",
        reason,
        referenceEmi,
        monthlySaving,
        assumption: null,
      };
    }

    const baselineEmi = emiForRate(comparisonPrincipal, referenceRate, months);

    if (benefit.kind === "none") {
      referenceEmi = baselineEmi;
      monthlySaving = 0;
      assumption =
        "No scheme-wide rate subsidy is published; the lender sets the rate. ₹0 is the verified benefit from official terms, not an offered rate.";
    } else if (benefit.kind === "principal_subsidy") {
      const subsidisedPrincipal = Math.round(comparisonPrincipal * (1 - benefit.share));
      referenceEmi = emiForRate(subsidisedPrincipal, referenceRate, months);
      monthlySaving =
        baselineEmi !== null && referenceEmi !== null ? Math.max(0, baselineEmi - referenceEmi) : null;
      assumption = `Uses this loan's True APR (${referenceRate.toFixed(1)}%) as a common reference rate and the official ${benefit.label}. Not an offer.`;
    } else {
      const subsidisedRate = Math.max(0, referenceRate - benefit.points);
      referenceEmi = emiForRate(comparisonPrincipal, subsidisedRate, months);
      monthlySaving =
        baselineEmi !== null && referenceEmi !== null ? Math.max(0, baselineEmi - referenceEmi) : null;
      assumption = `Uses this loan's True APR (${referenceRate.toFixed(1)}%) as a common reference rate less the official ${benefit.label}, credited only on timely repayment. Not an offer.`;
    }

    return {
      scheme,
      status,
      statusLabel:
        status === "worth_checking" ? "Worth checking" : "Official conditions to verify",
      reason,
      referenceEmi,
      monthlySaving,
      assumption,
    };
  });
}

export function shouldShowGovtMatcher(input: {
  apr: number | null;
  foirZone: "safe" | "caution" | "danger";
}): boolean {
  return (input.apr !== null && Number.isFinite(input.apr) && input.apr > 15) || input.foirZone !== "safe";
}
