import { Suspense } from "react";
import { PocketRealityScreen } from "@/components/pocket-reality/pocket-reality-screen";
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
  const emi = parsePositiveNumber(first(params.emi)) ?? DEFAULT_SURVIVAL_INPUTS.newEmi;
  const principal = parsePositiveNumber(first(params.principal));
  const tenure = parsePositiveNumber(first(params.tenure));
  const deductions = parseNonNegativeNumber(first(params.deductions));
  const apr = parsePositiveNumber(first(params.apr));
  const insurancePremium = parseNonNegativeNumber(first(params.insurance));
  const findings = parseFindingsParam(first(params.findings));

  return (
    <PocketRealityScreen
      initialContext={{
        emi,
        principal,
        tenure,
        deductions,
        apr,
        insurancePremium,
        findings,
      }}
    />
  );
}
