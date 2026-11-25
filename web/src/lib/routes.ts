import type { AuditStatus, FlagFamily } from "./rbi-audit";

export const BUDGET_ROUTE: string | null = "/budget";

export interface AuditFinding {
  family: FlagFamily;
  status: AuditStatus;
}

const ALLOWED_FAMILIES: readonly FlagFamily[] = [
  "bundled_insurance",
  "penal_charges",
  "foreclosure_lockin",
  "cooling_off",
];

function encodeFindings(findings: AuditFinding[] | undefined): string | null {
  if (!findings || findings.length === 0) return null;
  const pairs = findings
    .filter(
      (finding) =>
        ALLOWED_FAMILIES.includes(finding.family) &&
        (finding.status === "potential" || finding.status === "confirmed"),
    )
    .map((finding) => `${finding.family}:${finding.status}`);
  return pairs.length > 0 ? pairs.join(",") : null;
}

export function parseFindingsParam(raw: string | null | undefined): AuditFinding[] {
  if (!raw) return [];
  const findings: AuditFinding[] = [];
  for (const pair of raw.split(",")) {
    const [family, status] = pair.split(":");
    if (ALLOWED_FAMILIES.includes(family as FlagFamily) && (status === "potential" || status === "confirmed")) {
      findings.push({ family: family as FlagFamily, status });
    }
  }
  return findings;
}

export interface LoanContextParams {
  emi: number;
  principal?: number | null;
  tenure?: number | null;
  deductions?: number | null;
  apr?: number | null;
}

export function budgetRouteHref(emi: number, context?: Omit<LoanContextParams, "emi">): string | null {
  if (!BUDGET_ROUTE) return null;
  const params = new URLSearchParams({ emi: String(emi) });
  if (context?.principal && context.principal > 0) params.set("principal", String(context.principal));
  if (context?.tenure && context.tenure > 0) params.set("tenure", String(context.tenure));
  if (context?.deductions !== undefined && context.deductions !== null && context.deductions >= 0) {
    params.set("deductions", String(context.deductions));
  }
  if (context?.apr !== undefined && context.apr !== null && Number.isFinite(context.apr)) {
    params.set("apr", context.apr.toFixed(1));
  }
  return `${BUDGET_ROUTE}?${params.toString()}`;
}

export function auditBudgetHref(
  emi: number,
  principal: number,
  apr: number | null,
  extra?: {
    tenure?: number | null;
    deductions?: number | null;
    findings?: AuditFinding[];
    insurancePremium?: number | null;
  },
): string {
  const params = new URLSearchParams({
    emi: String(emi),
    principal: String(principal),
  });
  if (extra?.tenure && extra.tenure > 0) params.set("tenure", String(extra.tenure));
  if (extra?.deductions !== undefined && extra.deductions !== null && extra.deductions >= 0) {
    params.set("deductions", String(extra.deductions));
  }
  const findings = encodeFindings(extra?.findings);
  if (findings) params.set("findings", findings);
  if (
    extra?.insurancePremium !== undefined &&
    extra.insurancePremium !== null &&
    Number.isFinite(extra.insurancePremium) &&
    extra.insurancePremium > 0
  ) {
    params.set("insurance", String(Math.round(extra.insurancePremium)));
  }
  if (apr !== null && Number.isFinite(apr)) params.set("apr", apr.toFixed(1));
  return `/budget?${params.toString()}`;
}

export function editLoanHref(context: LoanContextParams): string {
  const params = new URLSearchParams({ edit: "1", emi: String(context.emi) });
  if (context.principal && context.principal > 0) params.set("principal", String(context.principal));
  if (context.tenure && context.tenure > 0) params.set("tenure", String(context.tenure));
  if (context.deductions !== undefined && context.deductions !== null && context.deductions >= 0) {
    params.set("deductions", String(context.deductions));
  }
  return `/?${params.toString()}`;
}
