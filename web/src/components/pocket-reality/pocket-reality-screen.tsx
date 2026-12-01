"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { pressMotion, riseChild, staggerParent } from "@/lib/motion-presets";
import { Logomark } from "@/components/loan-xray/logomark";
import { PrivacyPill } from "@/components/loan-xray/privacy-pill";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { formatINR } from "@/lib/math";
import { computeFinanceApi, localFallbackEnabled } from "@/lib/api-client";
import { loadAuditSession } from "@/lib/audit-session";
import { toSurvivalResult } from "@/lib/m8-adapters";
import { JourneyNav } from "@/components/journey/journey-nav";
import { financeRequestKey, selectCurrentValue, type KeyedValue } from "@/lib/finance-freshness";
import type { AuditResponse, BackendLoanResult } from "@/lib/m8-types";
import { editLoanHref, type AuditFinding } from "@/lib/routes";
import type { LenderQuestionFinding } from "@/lib/negotiation";
import {
  calculateSurvival,
  DEFAULT_SURVIVAL_INPUTS,
  didCrossPositiveToNegative,
  type ShockMode,
} from "@/lib/survival";
import { ContextualActions } from "./contextual-actions";
import { FoirMeterCard } from "./foir-meter-card";
import { PocketInputsCard } from "./pocket-inputs-card";
import { StressSandbox } from "./stress-sandbox";
import { SurvivalCards } from "./survival-cards";

export type FinanceSource = "pending" | "backend" | "fallback" | "unavailable";

export interface PocketRealityInitialContext {
  emi: number;
  principal: number | null;
  tenure: number | null;
  deductions: number | null;
  apr: number | null;
  insurancePremium?: number | null;
  findings?: AuditFinding[];
}

export function PocketRealityScreen({
  initialContext,
}: {
  initialContext: PocketRealityInitialContext;
}) {
  const reduceMotion = useReducedMotion();
  const [salary, setSalary] = React.useState<number>(DEFAULT_SURVIVAL_INPUTS.salary);
  const [expenses, setExpenses] = React.useState<number>(DEFAULT_SURVIVAL_INPUTS.expenses);
  const [existingEmis, setExistingEmis] = React.useState<number>(
    DEFAULT_SURVIVAL_INPUTS.existingEmis,
  );
  const [includePlannedSavings, setIncludePlannedSavings] = React.useState<boolean>(
    DEFAULT_SURVIVAL_INPUTS.includePlannedSavings,
  );
  const [incomeChangePercent, setIncomeChangePercent] = React.useState<number>(
    DEFAULT_SURVIVAL_INPUTS.incomeChangePercent,
  );
  const [unexpectedExpense, setUnexpectedExpense] = React.useState<number>(
    DEFAULT_SURVIVAL_INPUTS.unexpectedExpense,
  );
  const [shockMode, setShockMode] = React.useState<ShockMode>(DEFAULT_SURVIVAL_INPUTS.shockMode);
  const [draggingSlider, setDraggingSlider] = React.useState(false);
  const [hapticCount, setHapticCount] = React.useState(0);
  // SSR-safe initial state: identical on server and during hydration.
  // Browser-only session data is hydrated after mounting (see effect below),
  // so the first render never diverges between server HTML and client.
  const [sessionAudit, setSessionAudit] = React.useState<AuditResponse | null>(null);
  const [hydrated, setHydrated] = React.useState(false);
  const [remoteLoan, setRemoteLoan] = React.useState<KeyedValue<BackendLoanResult> | null>(null);
  const [remoteSurvival, setRemoteSurvival] = React.useState<
    KeyedValue<ReturnType<typeof toSurvivalResult>> | null
  >(null);
  const [financeSource, setFinanceSource] = React.useState<FinanceSource>("pending");

  // Hydrate the session-only audit hand-off after mounting. This keeps SSR and
  // the initial client render identical ("pending") and only then reveals the
  // cached audit metadata. Cached finance figures are not reused: the local
  // verified engine renders the current inputs immediately, and the fresh
  // Python result is promoted only when its request key still matches.
  // Intentional one-time post-mount hydration, not derived state.
  React.useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- SSR/hydration parity requires null-first render + mount hydration */
    const audit = loadAuditSession();
    if (audit) setSessionAudit(audit);
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const newEmi =
    Number.isFinite(initialContext.emi) && initialContext.emi > 0
      ? Math.round(initialContext.emi)
      : DEFAULT_SURVIVAL_INPUTS.newEmi;

  const financeKey = React.useMemo(
    () =>
      financeRequestKey([
        initialContext.principal ?? 100_000,
        newEmi,
        initialContext.tenure ?? 24,
        initialContext.deductions ?? 0,
        salary,
        expenses,
        existingEmis,
        DEFAULT_SURVIVAL_INPUTS.plannedSavings,
        includePlannedSavings,
        incomeChangePercent,
        unexpectedExpense,
        shockMode,
      ]),
    [
      initialContext.principal,
      initialContext.tenure,
      initialContext.deductions,
      newEmi,
      salary,
      expenses,
      existingEmis,
      includePlannedSavings,
      incomeChangePercent,
      unexpectedExpense,
      shockMode,
    ],
  );
  const remoteMatches = Boolean(remoteSurvival && remoteSurvival.key === financeKey);

  const localResult = React.useMemo(
    () =>
      calculateSurvival({
        salary,
        expenses,
        existingEmis,
        newEmi,
        plannedSavings: DEFAULT_SURVIVAL_INPUTS.plannedSavings,
        includePlannedSavings,
        incomeChangePercent,
        unexpectedExpense,
        shockMode,
      }),
    [
      salary,
      expenses,
      existingEmis,
      newEmi,
      includePlannedSavings,
      incomeChangePercent,
      unexpectedExpense,
      shockMode,
    ],
  );

  React.useEffect(() => {
    let active = true;
    const key = financeRequestKey([
      initialContext.principal ?? 100_000,
      newEmi,
      initialContext.tenure ?? 24,
      initialContext.deductions ?? 0,
      salary,
      expenses,
      existingEmis,
      DEFAULT_SURVIVAL_INPUTS.plannedSavings,
      includePlannedSavings,
      incomeChangePercent,
      unexpectedExpense,
      shockMode,
    ]);
    const timer = window.setTimeout(() => {
      setFinanceSource("pending");
      computeFinanceApi({
        loan: {
          principal: initialContext.principal ?? 100_000,
          emi: newEmi,
          tenure: initialContext.tenure ?? 24,
          deductions: initialContext.deductions ?? 0,
        },
        survival: {
          salary,
          expenses,
          existing_emis: existingEmis,
          new_emi: newEmi,
          planned_savings: DEFAULT_SURVIVAL_INPUTS.plannedSavings,
          include_planned_savings: includePlannedSavings,
          income_change_percent: incomeChangePercent,
          unexpected_expense: unexpectedExpense,
          shock_mode: shockMode,
        },
      })
        .then((finance) => {
          if (!active) return;
          setRemoteSurvival({ key, value: toSurvivalResult(finance.survival) });
          setRemoteLoan({ key, value: finance.loan });
          setFinanceSource("backend");
        })
        .catch(() => {
          if (!active) return;
          setRemoteSurvival(null);
          setRemoteLoan(null);
          setFinanceSource(localFallbackEnabled() ? "fallback" : "unavailable");
        });
    }, 120);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    salary,
    expenses,
    existingEmis,
    newEmi,
    includePlannedSavings,
    incomeChangePercent,
    unexpectedExpense,
    shockMode,
    initialContext.principal,
    initialContext.tenure,
    initialContext.deductions,
  ]);

  // During a drag the local mirror keeps the 60fps feel. At rest, the verified
  // local engine renders the current inputs immediately and a backend result is
  // promoted only while its request key still matches those inputs.
  const result = draggingSlider
    ? localResult
    : selectCurrentValue(localResult, remoteSurvival, financeKey);
  const currentRemoteLoan =
    remoteLoan && remoteLoan.key === financeKey ? remoteLoan.value : null;

  // Rich lender-question evidence comes from the session audit when the user
  // arrived via Screen 1; the URL-param findings keep direct visits working.
  const richFindings = React.useMemo<LenderQuestionFinding[]>(
    () =>
      sessionAudit
        ? sessionAudit.flags.map((flag) => ({
            family: flag.family,
            status: flag.status,
            rupeeImpact: flag.rupee_impact ?? null,
            clauseQuote: flag.clause_quote ?? null,
          }))
        : (initialContext.findings ?? []),
    [sessionAudit, initialContext.findings],
  );

  const previousSurplusRef = React.useRef({
    plannedSurplus: result.plannedSurplus,
    realWorldSurplus: result.realWorldSurplus,
    shockSurplus: result.shockSurplus,
  });
  // FOIR zone (safe/caution/danger) is a meaningful threshold crossing:
  // haptics fire only when the zone actually changes, never on every tick.
  const previousZoneRef = React.useRef(result.foirZone);

  const fireBoundaryHapticIfCrossed = React.useCallback(
    (nextInputs: {
      incomeChangePercent?: number;
      unexpectedExpense?: number;
      shockMode?: ShockMode;
    }) => {
      const nextResult = calculateSurvival({
        salary,
        expenses,
        existingEmis,
        newEmi,
        plannedSavings: DEFAULT_SURVIVAL_INPUTS.plannedSavings,
        includePlannedSavings,
        incomeChangePercent: nextInputs.incomeChangePercent ?? incomeChangePercent,
        unexpectedExpense: nextInputs.unexpectedExpense ?? unexpectedExpense,
        shockMode: nextInputs.shockMode ?? shockMode,
      });

      const crossed = didCrossPositiveToNegative(previousSurplusRef.current, nextResult);
      const zoneChanged = previousZoneRef.current !== nextResult.foirZone;
      previousSurplusRef.current = {
        plannedSurplus: nextResult.plannedSurplus,
        realWorldSurplus: nextResult.realWorldSurplus,
        shockSurplus: nextResult.shockSurplus,
      };
      previousZoneRef.current = nextResult.foirZone;

      if ((crossed || zoneChanged) && !reduceMotion) {
        setHapticCount((count) => count + 1);
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          try {
            navigator.vibrate(10);
          } catch {
            // Ignore browser haptic permission restrictions
          }
        }
      }
    },
    [
      salary,
      expenses,
      existingEmis,
      newEmi,
      includePlannedSavings,
      incomeChangePercent,
      unexpectedExpense,
      shockMode,
      reduceMotion,
    ],
  );

  React.useEffect(() => {
    previousSurplusRef.current = {
      plannedSurplus: result.plannedSurplus,
      realWorldSurplus: result.realWorldSurplus,
      shockSurplus: result.shockSurplus,
    };
    previousZoneRef.current = result.foirZone;
  }, [result.plannedSurplus, result.realWorldSurplus, result.shockSurplus, result.foirZone]);

  const handleIncomeSliderChange = (nextPercent: number) => {
    fireBoundaryHapticIfCrossed({ incomeChangePercent: nextPercent });
    setIncomeChangePercent(nextPercent);
  };

  const handleUnexpectedExpenseChange = (nextAmount: number) => {
    fireBoundaryHapticIfCrossed({ unexpectedExpense: nextAmount });
    setUnexpectedExpense(nextAmount);
  };

  const handleShockModeChange = (nextMode: ShockMode) => {
    fireBoundaryHapticIfCrossed({ shockMode: nextMode });
    setShockMode(nextMode);
  };

  const handleResetSliders = () => {
    setIncomeChangePercent(0);
    setUnexpectedExpense(0);
  };

  const editHref = editLoanHref({
    emi: newEmi,
    principal: initialContext.principal,
    tenure: initialContext.tenure,
    deductions: initialContext.deductions,
    apr: initialContext.apr,
  });

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="bg-canvas">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-12">
          <Link
            href={editHref}
            className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-[10px] pr-2 focus-visible:outline-none"
          >
            <Logomark className="size-[26px] shrink-0" />
            <span className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
              ArthaCheck
            </span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <PrivacyPill active={false} />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <motion.main
        className="px-4 pt-3 pb-16 sm:px-12 sm:pt-5"
        variants={staggerParent(reduceMotion)}
        initial="initial"
        animate="animate"
      >
        <JourneyNav current={3} hasLoan={Number.isFinite(newEmi) && newEmi > 0} hrefForStep={(step) => step === 3 ? null : step < 3 ? editHref : null} />
        {/* Pinned Context Header Pill */}
        <motion.div
          data-testid="context-header-pill"
          variants={riseChild(reduceMotion)}
          className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-hairline bg-surface px-4 py-2.5 shadow-card sm:px-5"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="size-2 shrink-0 rounded-full bg-mint" aria-hidden="true" />
            <p className="tabular-figures text-[13px] font-medium text-ink sm:text-[14px]">
              Testing {formatINR(newEmi)} / mo
            </p>
            {initialContext.principal !== null && initialContext.principal > 0 && (
              <span className="tabular-figures text-[12px] text-muted-ink">
                · Loan {formatINR(initialContext.principal)}
              </span>
            )}
            {initialContext.apr !== null && Number.isFinite(initialContext.apr) && (
              <span className="tabular-figures text-[12px] text-amber-ink">
                · Yearly cost {initialContext.apr.toFixed(1)}% <span className="text-muted-ink">(APR)</span>
              </span>
            )}
          </div>

          <motion.span {...pressMotion(reduceMotion)} className="inline-flex">
            <Link
              href={editHref}
              data-testid="edit-loan-link"
              className="inline-flex min-h-12 items-center justify-center rounded-[12px] border border-hairline bg-sandbox/70 px-4 text-[13px] font-medium text-ink transition-colors hover:bg-sandbox focus-visible:outline-none"
            >
              Edit Loan
            </Link>
          </motion.span>
        </motion.div>

        <p data-testid="finance-engine-note" className="mt-2 text-[11px] text-muted-ink">
          {!hydrated
            ? "Preparing calculation…"
            : remoteMatches && financeSource === "backend"
              ? `Figures calculated by the Python engine.${sessionAudit ? ` Audit source: ${sessionAudit.source_label}.` : ""}`
              : financeSource === "fallback"
                ? "Local calculation — backend unavailable (golden-vector parity verified)."
                : financeSource === "unavailable"
                  ? "Calculation unavailable — the backend could not be reached."
                  : "Local calculation — verifying with the Python engine…"}
        </p>

        {/* Screen 2 Editorial Header */}
        <motion.header variants={riseChild(reduceMotion)} className="mt-6 max-w-[780px]">
          <p className="eyebrow">Can you afford this loan?</p>
          <h1 className="display-heading mt-1 font-serif text-[40px] leading-[1.04] text-ink sm:text-[54px]">
            Will a <em className="italic">bad month</em> still work?
          </h1>
          <p className="mt-2.5 max-w-[620px] text-[15px] leading-relaxed text-muted-ink sm:text-[16px]">
            Test this {formatINR(newEmi)}/mo EMI against real spending and a small emergency first.
          </p>
        </motion.header>

        {/* Two-column workspace on desktop, thumb-friendly stack on mobile */}
        <div className="mt-7 grid gap-6 xl:grid-cols-[430px_minmax(0,1fr)] xl:items-start xl:gap-8">
          {/* Section A: 3-Field Quick Pocket Input + Planned Savings Toggle */}
          <motion.div variants={riseChild(reduceMotion)} className="min-w-0">
            <PocketInputsCard
              salary={salary}
              expenses={expenses}
              existingEmis={existingEmis}
              plannedSavings={DEFAULT_SURVIVAL_INPUTS.plannedSavings}
              includePlannedSavings={includePlannedSavings}
              onSalaryChange={setSalary}
              onExpensesChange={setExpenses}
              onExistingEmisChange={setExistingEmis}
              onTogglePlannedSavings={setIncludePlannedSavings}
            />
          </motion.div>

          {/* Section B & Section C: FOIR Meter, 3 Survival Cards & Live Stress Sliders */}
          <motion.div variants={riseChild(reduceMotion)} className="min-w-0 space-y-6">
            <FoirMeterCard result={result} instant={draggingSlider} />

            <SurvivalCards
              result={result}
              onShockModeChange={handleShockModeChange}
              instant={draggingSlider}
            />

            <StressSandbox
              incomeChangePercent={incomeChangePercent}
              unexpectedExpense={unexpectedExpense}
              result={result}
              hapticCount={hapticCount}
              onIncomeChange={handleIncomeSliderChange}
              onUnexpectedExpenseChange={handleUnexpectedExpenseChange}
              onPresetSelect={handleUnexpectedExpenseChange}
              onReset={handleResetSliders}
              onDragChange={setDraggingSlider}
            />
          </motion.div>
        </div>

        <motion.div variants={riseChild(reduceMotion)}>
          <ContextualActions
            context={{
              emi: newEmi,
              principal: initialContext.principal,
              tenure: initialContext.tenure,
              deductions: initialContext.deductions,
              apr: initialContext.apr,
              insurancePremium: initialContext.insurancePremium ?? null,
              findings: richFindings,
            }}
            result={result}
            loanResult={currentRemoteLoan}
            auditFields={sessionAudit?.fields ?? null}
            auditFlags={sessionAudit?.flags ?? []}
            sourceLabel={sessionAudit?.source_label ?? "Loan offer"}
          />
        </motion.div>
      </motion.main>
    </div>
  );
}
