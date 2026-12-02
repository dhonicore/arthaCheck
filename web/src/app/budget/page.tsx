import { Suspense } from "react";
import { LegacyBudgetContent } from "./legacy-budget-content";
import { parseFindingsParam } from "@/lib/routes";
import { DEFAULT_SURVIVAL_INPUTS } from "@/lib/survival";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function parsePositiveNumber(raw: string | null): number | null {
  if (raw === null) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseNonNegativeNumber(raw: string | null): number | null {
  if (raw === null) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export default function BudgetPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-canvas px-4 py-5 sm:px-12" />}>
      <BudgetRouteContent searchParams={searchParams} />
    </Suspense>
  );
}

async function BudgetRouteContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const emiRaw = first(params.emi);
  const principalRaw = first(params.principal);
  const tenureRaw = first(params.tenure);
  const deductionsRaw = first(params.deductions);
  const aprRaw = first(params.apr);
  const insuranceRaw = first(params.insurance);
  const emi = parsePositiveNumber(emiRaw) ?? DEFAULT_SURVIVAL_INPUTS.newEmi;
  const principal = parsePositiveNumber(principalRaw);
  const tenure = parsePositiveNumber(tenureRaw);
  const deductions = parseNonNegativeNumber(deductionsRaw);
  const insurancePremium = parseNonNegativeNumber(insuranceRaw);
  const findings = parseFindingsParam(first(params.findings));

  return (
    <LegacyBudgetContent
      initial={{
        emi,
        principal,
        tenure,
        deductions,
        insurancePremium,
        findings,
        hasFinancialParams:
          emiRaw !== null ||
          principalRaw !== null ||
          tenureRaw !== null ||
          deductionsRaw !== null ||
          aprRaw !== null ||
          insuranceRaw !== null,
      }}
    />
  );
}
