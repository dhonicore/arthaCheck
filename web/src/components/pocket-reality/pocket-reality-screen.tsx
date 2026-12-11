"use client";

import * as React from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { pressMotion, riseChild, staggerParent } from "@/lib/motion-presets";
import { Logomark } from "@/components/loan-xray/logomark";
import { PrivacyPill } from "@/components/loan-xray/privacy-pill";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { CtaArrow } from "@/components/ui/cta-arrow";
import { Disclosure } from "@/components/ui/disclosure";
import { computeFinanceApi, localFallbackEnabled } from "@/lib/api-client";
import { loadAuditSession } from "@/lib/audit-session";
import { toSurvivalResult } from "@/lib/m8-adapters";
import { financeRequestKey, selectCurrentValue, type KeyedValue } from "@/lib/finance-freshness";
import type { AuditResponse, BackendLoanResult } from "@/lib/m8-types";
import { editLoanHref, type AuditFinding } from "@/lib/routes";
import { buildNegotiationMessage, whatsappHref, type LenderQuestionFinding } from "@/lib/negotiation";
import {
  calculateSurvival,
  DEFAULT_SURVIVAL_INPUTS,
  didCrossPositiveToNegative,
  formatFoirPercent,
  type ShockMode,
} from "@/lib/survival";
import { ContextualActions } from "./contextual-actions";
import { FoirMeterCard } from "./foir-meter-card";
import { LanguageSelector } from "@/components/ui/language-selector";
import { useLanguage } from "@/lib/i18n";
import { PocketInputsCard } from "./pocket-inputs-card";
import { UsualMonthVerdict, WhatIfControls } from "./usual-month-hero";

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
  editHref,
  topNav,
  sampleLoan = false,
  redacted = false,
}: {
  initialContext: PocketRealityInitialContext;
  /** Opaque edit destination (no figures in the URL). Defaults to legacy. */
  editHref?: string;
  /** Step navigation rendered between header and content. */
  topNav?: React.ReactNode;
  sampleLoan?: boolean;
  redacted?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const { t } = useLanguage();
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
  const [realWorldBufferPercent, setRealWorldBufferPercent] = React.useState<number>(
    DEFAULT_SURVIVAL_INPUTS.realWorldBufferPercent,
  );
  const [draggingSlider, setDraggingSlider] = React.useState(false);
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
        realWorldBufferPercent,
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
      realWorldBufferPercent,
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
        realWorldBufferPercent,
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
      realWorldBufferPercent,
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
          real_world_buffer_percent: realWorldBufferPercent,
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
    realWorldBufferPercent,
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
      realWorldBufferPercent?: number;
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
        realWorldBufferPercent: nextInputs.realWorldBufferPercent ?? realWorldBufferPercent,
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
      realWorldBufferPercent,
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

  const handleRealWorldBufferChange = (nextPercent: number) => {
    fireBoundaryHapticIfCrossed({ realWorldBufferPercent: nextPercent });
    setRealWorldBufferPercent(nextPercent);
  };

  const handleResetSliders = () => {
    setIncomeChangePercent(0);
    setUnexpectedExpense(0);
    setRealWorldBufferPercent(DEFAULT_SURVIVAL_INPUTS.realWorldBufferPercent);
  };

  const legacyEditHref = editLoanHref({
    emi: newEmi,
    principal: initialContext.principal,
    tenure: initialContext.tenure,
    deductions: initialContext.deductions,
    apr: initialContext.apr,
  });
  const resolvedEditHref = editHref ?? legacyEditHref;

  const statusNote = !hydrated
    ? t("status.preparing")
    : remoteMatches && financeSource === "backend"
      ? t("status.checked")
      : financeSource === "fallback"
        ? t("status.checkedFallback")
        : financeSource === "unavailable"
          ? t("status.checkedUnavailable")
          : t("status.checking");

  const foirZoneWord =
    result.foirZone === "safe"
      ? t("foir.safeZone")
      : result.foirZone === "caution"
        ? t("foir.tightBuffer")
        : t("foir.dangerZone");
  const foirTitle = result.incomeMissing
    ? `${t("foir.title")} · ${t("foir.incomeMissing")}`
    : `${t("foir.title")} · ${formatFoirPercent(result.foir)}% ${t("foir.ofTakeHome")}, ${foirZoneWord}`;

  const lenderMessage = React.useMemo(
    () =>
      buildNegotiationMessage({
        findings: richFindings,
        principal: initialContext.principal,
        emi: newEmi,
        tenure: initialContext.tenure,
        deductions: initialContext.deductions,
        insurancePremium: initialContext.insurancePremium ?? null,
      }),
    [
      richFindings,
      initialContext.principal,
      newEmi,
      initialContext.tenure,
      initialContext.deductions,
      initialContext.insurancePremium,
    ],
  );
  const lenderHref = lenderMessage ? whatsappHref(lenderMessage) : null;
  const [inputFocused, setInputFocused] = React.useState(false);

  React.useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        setInputFocused(true);
      }
    };
    const onFocusOut = () => setInputFocused(false);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return (
    <div className="min-h-dvh bg-canvas pb-24 sm:pb-16">
      <header className="bg-canvas">
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-8">
          <Link
            href={resolvedEditHref}
            className="flex min-h-12 min-w-0 items-center gap-2 rounded-[10px] pr-1 focus-visible:outline-none sm:gap-2.5 sm:pr-2"
          >
            <Logomark className="size-[26px] shrink-0" />
            <span className="truncate text-[16px] font-semibold tracking-[-0.01em] text-ink">
              ArthaCheck
            </span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            {sampleLoan && (
              <span className="hidden rounded-full bg-amber-tint px-3 py-1.5 text-[12px] font-medium text-amber-ink sm:inline-flex">
                Sample data
              </span>
            )}
            <PrivacyPill active={redacted} shortLabel="On this device" />
            <LanguageSelector />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {topNav ? <div className="mx-auto w-full max-w-[1120px] px-4 pt-2 sm:px-8">{topNav}</div> : null}

      <motion.main
        className="app-shell pt-6 pb-16 sm:pt-8"
        variants={staggerParent(reduceMotion)}
        initial="initial"
        animate="animate"
      >
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
          <motion.div variants={riseChild(reduceMotion)} className="order-2 min-w-0 lg:order-1 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            <div className="hidden lg:block">
              <p className="text-[12px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                Your month
              </p>
              <h1 className="mt-2 font-serif text-[42px] leading-[1.05] tracking-[-0.02em] text-ink">
                Will this fit into your life?
              </h1>
            </div>
            <div className="mt-0 lg:mt-[18px]">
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
                showSavings={false}
              />
            </div>
          </motion.div>

          <motion.div variants={riseChild(reduceMotion)} className="order-1 min-w-0 lg:order-2 lg:col-start-2 lg:row-start-1">
            <UsualMonthVerdict result={result} instant={draggingSlider} />
          </motion.div>

          <div className="order-3 min-w-0 lg:col-start-2 lg:row-start-2">
            <motion.div variants={riseChild(reduceMotion)}>
              <Disclosure id="foir-detail" title={foirTitle}>
                <FoirMeterCard result={result} instant={draggingSlider} />
              </Disclosure>
            </motion.div>

            <motion.div variants={riseChild(reduceMotion)} className="mt-2.5">
              <Disclosure id="scenarios-detail" title={t("scenarios.title")}>
                <WhatIfControls
                  result={result}
                  incomeChangePercent={incomeChangePercent}
                  unexpectedExpense={unexpectedExpense}
                  onIncomeChange={handleIncomeSliderChange}
                  onUnexpectedExpense={handleUnexpectedExpenseChange}
                  onPresetSelect={handleUnexpectedExpenseChange}
                  onReset={handleResetSliders}
                  onDragChange={setDraggingSlider}
                  plannedSavings={DEFAULT_SURVIVAL_INPUTS.plannedSavings}
                  includePlannedSavings={includePlannedSavings}
                  onTogglePlannedSavings={setIncludePlannedSavings}
                  onShockModeChange={handleShockModeChange}
                  realWorldBufferPercent={realWorldBufferPercent}
                  onRealWorldBufferChange={handleRealWorldBufferChange}
                />
              </Disclosure>
            </motion.div>

            <motion.div variants={riseChild(reduceMotion)} className="mt-2.5">
              <Disclosure id="next-steps" title={t("actions.nextSteps")}>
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
                  bare
                />
              </Disclosure>
            </motion.div>
          </div>
        </div>

        <p data-testid="finance-engine-note" className="mt-8 text-[11px] text-muted-ink">
          {statusNote}
        </p>
      </motion.main>

      {lenderHref && !inputFocused && (
        <div
          className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-canvas px-5 pt-3.5 sm:hidden"
          style={{ paddingBottom: "max(20px, env(safe-area-inset-bottom))" }}
        >
          <motion.a
            href={lenderHref}
            target="_blank"
            rel="noopener noreferrer"
            {...pressMotion(reduceMotion)}
            className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-ink px-5 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
          >
            Message my lender <CtaArrow />
          </motion.a>
        </div>
      )}
    </div>
  );
}
