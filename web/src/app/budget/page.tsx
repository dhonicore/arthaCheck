import { Suspense } from "react";
import Link from "next/link";
import { formatINR } from "@/lib/math";
import { Logomark } from "@/components/loan-xray/logomark";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default function BudgetPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-canvas px-4 py-5 sm:px-12" />}>
      <BudgetContext searchParams={searchParams} />
    </Suspense>
  );
}

async function BudgetContext({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const emi = Number(first(params.emi) ?? 0);
  const principal = Number(first(params.principal) ?? 0);
  const apr = Number(first(params.apr) ?? NaN);
  const emiLabel = Number.isFinite(emi) && emi > 0 ? formatINR(emi) : "this EMI";

  return (
    <main className="min-h-dvh bg-canvas px-4 py-5 sm:px-12 sm:py-6">
      <header className="flex h-12 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Logomark className="size-[26px] shrink-0" />
          <span className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
            ArthaCheck
          </span>
        </div>
        <span className="rounded-pill border border-hairline bg-surface px-3.5 py-[7px] text-[12.5px] font-medium text-pill-ink">
          Screen 2 arrives in M5
        </span>
      </header>

      <section className="mt-8 max-w-[760px]">
        <p className="eyebrow">Pocket Reality</p>
        <h1 className="display-heading mt-1 font-serif text-[40px] leading-[1.05] text-ink sm:text-[52px]">
          Testing New Loan: {emiLabel} / mo EMI
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted-ink">
          The loan context reached this screen intact. Budget inputs, FOIR and survival cards are
          implemented in M5, not in this build.
        </p>
        <div className="mt-6 rounded-pill border border-hairline bg-surface px-4 py-3 text-[12px] text-label">
          <span className="tabular-figures">
            Sanctioned {Number.isFinite(principal) && principal > 0 ? formatINR(principal) : "—"}
            {" · "}
            APR {Number.isFinite(apr) ? `${apr.toFixed(1)}%` : "—"}
          </span>
        </div>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-12 items-center rounded-[12px] bg-ink px-5 text-[13px] font-medium text-light transition-colors hover:bg-[#24221C] focus-visible:outline-none"
        >
          Back to Loan X-Ray
        </Link>
      </section>
    </main>
  );
}
