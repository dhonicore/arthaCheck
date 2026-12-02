"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { AprPanel } from "@/components/loan-xray/apr-panel";
import { Logomark } from "@/components/loan-xray/logomark";
import { ReceiptCard } from "@/components/loan-truth/receipt-card";
import { CheckProgress, CheckSteps } from "@/components/ui/check-steps";
import { MissingCheckSession } from "@/components/ui/missing-check-session";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { computeFinanceApi, localFallbackEnabled } from "@/lib/api-client";
import {
  checkBudgetHref,
  checkRisksHref,
  COMPARE_ROUTE,
  loadCheckSession,
  type CheckSession,
} from "@/lib/check-session";
import { financeRequestKey, selectCurrentValue, type KeyedValue } from "@/lib/finance-freshness";
import { calculateReceipt, type ReceiptInputs } from "@/lib/receipt";
import { toLoanResult } from "@/lib/m8-adapters";
import { formatINR } from "@/lib/math";
import {
  panelMotion,
  screenTransition,
  screenVariants,
  useReducedMotionSafe,
} from "@/lib/motion-presets";
import { canCalculateLoan, enteredField } from "@/lib/values";

/** Cost destination: verdict + receipt + True APR, bound to the check session. */
export function CheckCostScreen({ id }: { id: string }) {
  const reduceMotion = useReducedMotionSafe();
  const router = useRouter();
  const [session, setSession] = React.useState<CheckSession | null | undefined>(undefined);

  React.useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- SSR/hydration parity requires null-first render + mount hydration */
    setSession(loadCheckSession(id));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [id]);

  const loan = session?.loan;
  const inputs: ReceiptInputs = React.useMemo(
    () => ({
      principal: loan?.principal ?? 0,
      emi: loan?.emi ?? 0,
      tenure: loan?.tenure ?? 0,
      deductions: loan?.deductions ?? 0,
    }),
    [loan?.principal, loan?.emi, loan?.tenure, loan?.deductions],
  );
  const verified = React.useMemo(() => {
    if (!session) return false;
    if (session.uncertain.length > 0) return false;
    return canCalculateLoan({
      principal: enteredField(loan?.principal ?? null),
      emi: enteredField(loan?.emi ?? null),
      tenure: enteredField(loan?.tenure ?? null),
    });
  }, [session, loan?.principal, loan?.emi, loan?.tenure]);

  const localResult = React.useMemo(
    () => (verified ? calculateReceipt(inputs) : null),
    [verified, inputs],
  );
  const loanKey = React.useMemo(
    () => financeRequestKey([inputs.principal, inputs.emi, inputs.tenure, inputs.deductions]),
    [inputs.principal, inputs.emi, inputs.tenure, inputs.deductions],
  );
  const [remoteLoan, setRemoteLoan] = React.useState<KeyedValue<
    ReturnType<typeof toLoanResult>
  > | null>(null);

  // Promote the backend result only while its request key still matches, so a
  // slower response for older inputs can never replace newer figures.
  React.useEffect(() => {
    if (!verified) return;
    let active = true;
    const key = financeRequestKey([
      inputs.principal,
      inputs.emi,
      inputs.tenure,
      inputs.deductions,
    ]);
    const timer = window.setTimeout(() => {
      computeFinanceApi({
        loan: {
          principal: inputs.principal,
          emi: inputs.emi,
          tenure: inputs.tenure,
          deductions: inputs.deductions,
        },
        survival: { salary: 40000, expenses: 24000, existing_emis: 0, new_emi: inputs.emi },
      })
        .then((response) => {
          if (active) setRemoteLoan({ key, value: toLoanResult(response.loan) });
        })
        .catch(() => {
          if (active && localFallbackEnabled()) setRemoteLoan(null);
        });
    }, 120);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [verified, inputs.principal, inputs.emi, inputs.tenure, inputs.deductions]);

  if (session === undefined) {
    return <main className="app-shell py-10" aria-busy="true" />;
  }
  if (session === null) {
    return <MissingCheckSession id={id} />;
  }

  const result = verified ? selectCurrentValue(localResult, remoteLoan, loanKey) : null;

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-canvas">
        <div className="app-shell flex h-16 items-center justify-between gap-3 sm:h-[72px]">
          <Link href="/" className="flex min-h-11 min-w-11 items-center gap-2.5 focus-visible:outline-none">
            <Logomark className="size-[26px] shrink-0" />
            <span className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
              ArthaCheck
            </span>
          </Link>
          <div className="flex items-center gap-2">
            {session.sampleLoan && (
              <span className="rounded-full bg-amber-tint px-3 py-1.5 text-[12px] font-medium text-amber-ink">
                Sample data
              </span>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <motion.main
        variants={screenVariants(reduceMotion)}
        initial="initial"
        animate="animate"
        transition={screenTransition(reduceMotion)}
        className="app-shell pt-2 pb-16"
      >
        <CheckProgress active="cost" />
        <div className="mt-3 hidden sm:block">
          <CheckSteps
            id={id}
            active="cost"
            done={{ cost: verified, risks: session.confirmed, budget: false }}
          />
        </div>

        {verified && result && result.trueApr !== null ? (
          <motion.div {...panelMotion(reduceMotion)} className="mt-6">
            <header className="mb-5 max-w-[720px]">
              <p className="eyebrow">Verdict</p>
              <h1 className="display-heading mt-1 font-serif text-[36px] leading-[1.05] text-ink sm:text-[48px]">
                {formatINR(result.totalInterestAndFees)} extra for{" "}
                {formatINR(result.netCash)} in hand.
              </h1>
              <p className="mt-2.5 text-[15px] font-medium text-ink">
                <span className="tabular-figures">{formatINR(inputs.emi)} every month</span>
                {" for "}
                {inputs.tenure} months · You pay back{" "}
                <span className="tabular-figures">{formatINR(result.totalPayback)}</span> in total.
              </p>
            </header>
            <div className="check-grid">
              <div className="order-2 min-w-0 xl:order-1">
                <ReceiptCard
                  inputs={inputs}
                  result={result}
                  fieldsReady={verified}
                  onEdit={() => router.push(`/?edit-check=${encodeURIComponent(id)}`)}
                  initialBreakdown={undefined}
                  budgetHref={checkBudgetHref(id)}
                />
              </div>
              <div className="order-1 min-w-0 xl:order-2">
                <AprPanel
                  result={result}
                  fieldsReady={verified}
                  inputs={inputs}
                  advertisedRate={loan?.advertisedRate ?? null}
                  variant="receipt"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={checkRisksHref(id)}
                className="inline-flex min-h-12 items-center rounded-[14px] bg-ink px-6 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
              >
                Next: check risks →
              </Link>
              <Link
                href={COMPARE_ROUTE}
                className="inline-flex min-h-11 items-center px-2 text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
              >
                Compare
              </Link>
            </div>
          </motion.div>
        ) : (
          <div className="mt-6 max-w-[62ch]">
            <p className="eyebrow">Verdict</p>
            <h1 className="display-heading mt-1 font-serif text-[36px] leading-[1.05] text-ink sm:text-[48px]">
              These figures need attention first.
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-ink">
              {session.uncertain.length > 0
                ? "Some required fields are still awaiting confirmation. Confirm them on the risks check before the math runs."
                : "The sanctioned amount, monthly EMI and tenure are missing or invalid. Nothing is assumed."}{" "}
              <Link href="/" className="text-ink underline underline-offset-4">
                Enter figures →
              </Link>
            </p>
            <div className="mt-6">
              <Link
                href={checkBudgetHref(id)}
                className="inline-flex min-h-11 items-center px-2 text-[13px] font-medium text-ink underline decoration-underline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
              >
                Skip to affordability →
              </Link>
            </div>
          </div>
        )}
      </motion.main>
    </div>
  );
}
