"use client";

import { motion, useReducedMotion } from "motion/react";
import { RotateCcw } from "lucide-react";
import { pressMotion } from "@/lib/motion-presets";
import { Slider } from "@/components/ui/slider";
import { AnimatedFigure } from "@/components/loan-xray/spring-figure";
import { formatINR } from "@/lib/math";
import { EXPENSE_PRESETS, formatSignedINR, type SurvivalResult } from "@/lib/survival";

interface UsualMonthHeroProps {
  result: SurvivalResult;
  incomeChangePercent: number;
  unexpectedExpense: number;
  onIncomeChange: (percent: number) => void;
  onUnexpectedExpenseChange: (amount: number) => void;
  onPresetSelect: (amount: number) => void;
  onReset: () => void;
  onDragChange: (dragging: boolean) => void;
  instant?: boolean;
}

/**
 * Affordability focal point: the money left in a usual month dominates, with
 * the two what-if controls immediately beside their result. Calm wording for
 * shortfalls; full scenarios and the debt-load meter live in disclosures
 * below. Slider behavior (60fps local mirror, haptics at the boundary) is
 * unchanged from the previous sandbox.
 */
export function UsualMonthHero({
  result,
  incomeChangePercent,
  unexpectedExpense,
  onIncomeChange,
  onUnexpectedExpenseChange,
  onPresetSelect,
  onReset,
  onDragChange,
  instant = false,
}: UsualMonthHeroProps) {
  const reduceMotion = useReducedMotion();
  const isStressed = incomeChangePercent !== 0 || unexpectedExpense > 0;
  const incomeSign = incomeChangePercent > 0 ? "+" : "";
  const deltaSign = result.salaryDelta > 0 ? "+" : "";
  const short = result.realWorldSurplus < 0;

  return (
    <section
      aria-labelledby="usual-month-heading"
      data-testid="usual-month-hero"
      className="surface-card p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Usual month</p>
          <h2
            id="usual-month-heading"
            className="mt-1 font-serif text-[26px] leading-[1.1] text-ink sm:text-[30px]"
          >
            Left after bills and EMIs
          </h2>
        </div>
        {isStressed && (
          <motion.button
            type="button"
            onClick={onReset}
            {...pressMotion(reduceMotion)}
            className="inline-flex min-h-12 items-center gap-2 rounded-pill border border-hairline bg-surface px-4 text-[12px] font-medium text-ink transition-colors hover:bg-field focus-visible:outline-none"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reset what-ifs
          </motion.button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <AnimatedFigure
          value={result.realWorldSurplus}
          formatter={formatSignedINR}
          instant={instant}
          variant="serif"
          className={`text-[64px] leading-none tracking-[-0.03em] sm:text-[76px] ${
            short ? "text-danger-bright" : "text-ink"
          }`}
        />
        <span className={`text-[14px] font-medium ${short ? "text-danger-bright" : "text-mint-ink"}`}>
          {short ? "short" : "left"}
        </span>
      </div>
      <p className="mt-2 max-w-[62ch] text-[14px] leading-relaxed text-label">
        {short ? (
          <>
            This would leave you about{" "}
            <span className="tabular-figures font-medium text-danger-bright">
              {formatSignedINR(result.realWorldSurplus)}
            </span>{" "}
            short in a usual month. A smaller EMI, lower upfront costs, or waiting a few months
            could make it safer.
          </>
        ) : (
          <>
            About{" "}
            <span className="tabular-figures font-medium text-ink">
              {formatSignedINR(result.realWorldSurplus)}
            </span>{" "}
            should be left in a usual month after bills and EMIs.
          </>
        )}
      </p>
      <p className="mt-1.5 text-[12px] leading-relaxed text-muted-ink">
        A usual month adds everyday small spends (about 15% of living bills) on top of your plan.
        Good month:{" "}
        <span className="tabular-figures font-medium text-ink">
          {formatSignedINR(result.plannedSurplus)}
        </span>
        {" · "}Tough month:{" "}
        <span className="tabular-figures font-medium text-ink">
          {formatSignedINR(result.shockSurplus)}
        </span>
        .
      </p>

      <div className="mt-6 grid gap-4 border-t border-divider pt-5 lg:grid-cols-2">
        <div className="rounded-[16px] border border-hairline bg-field p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="hero-income-change" className="text-[13px] font-medium text-label">
              Pay change
            </label>
            <span
              data-testid="income-change-readout"
              className="tabular-figures text-[14px] font-medium text-ink"
            >
              {incomeSign}
              {incomeChangePercent}% ({deltaSign}
              {formatSignedINR(result.salaryDelta)} → {formatINR(result.effectiveSalary)}/mo)
            </span>
          </div>
          <div
            className="mt-2 touch-pan-y select-none"
            onPointerDown={() => onDragChange(true)}
            onPointerUp={() => onDragChange(false)}
            onPointerCancel={() => onDragChange(false)}
          >
            <Slider
              id="hero-income-change"
              aria-label="Pay change"
              min={-20}
              max={20}
              step={1}
              value={[incomeChangePercent]}
              onValueChange={(vals) => onIncomeChange(vals[0] ?? 0)}
              className="min-h-12 touch-pan-y [&_[data-slot=slider-range]]:bg-ink [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-ink [&_[data-slot=slider-thumb]]:bg-surface [&_[data-slot=slider-thumb]]:after:-inset-3 [&_[data-slot=slider-track]]:h-2 [&_[data-slot=slider-track]]:bg-field-border"
            />
          </div>
          <div className="tabular-figures flex items-center justify-between text-[11px] text-muted-ink">
            <span>-20%</span>
            <span>0%</span>
            <span>+20%</span>
          </div>
        </div>

        <div className="rounded-[16px] border border-hairline bg-field p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="hero-unexpected-expense" className="text-[13px] font-medium text-label">
              Extra expense this month
            </label>
            <span
              data-testid="unexpected-expense-readout"
              className="tabular-figures text-[14px] font-medium text-ink"
            >
              +{formatINR(unexpectedExpense)}
            </span>
          </div>
          <div
            className="mt-2 touch-pan-y select-none"
            onPointerDown={() => onDragChange(true)}
            onPointerUp={() => onDragChange(false)}
            onPointerCancel={() => onDragChange(false)}
          >
            <Slider
              id="hero-unexpected-expense"
              aria-label="Extra expense this month"
              min={0}
              max={15_000}
              step={500}
              value={[unexpectedExpense]}
              onValueChange={(vals) => onUnexpectedExpenseChange(vals[0] ?? 0)}
              className="min-h-12 touch-pan-y [&_[data-slot=slider-range]]:bg-ink [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-ink [&_[data-slot=slider-thumb]]:bg-surface [&_[data-slot=slider-thumb]]:after:-inset-3 [&_[data-slot=slider-track]]:h-2 [&_[data-slot=slider-track]]:bg-field-border"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-divider pt-3">
            {EXPENSE_PRESETS.map((preset) => {
              const active = unexpectedExpense === preset.amount;
              return (
                <motion.button
                  key={preset.id}
                  type="button"
                  onClick={() => onPresetSelect(active ? 0 : preset.amount)}
                  aria-pressed={active}
                  {...pressMotion(reduceMotion)}
                  className={`inline-flex min-h-12 items-center rounded-pill border px-3.5 text-[12px] font-medium transition-colors focus-visible:outline-none ${
                    active
                      ? "border-ink bg-ink text-on-ink"
                      : "border-hairline bg-surface/70 text-ink hover:bg-surface"
                  }`}
                >
                  {preset.label}
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-muted-ink">
        Assumes {formatINR(result.upiLeakage)}/mo of everyday extra spending
        {result.includePlannedSavings
          ? " and keeps your planned savings separate from the EMI math"
          : " and leaves planned savings out of the EMI math"}
        . Tough-month buffer:{" "}
        {result.shockMode === "pay_drop_10"
          ? `10% less pay (−${formatINR(result.shockBuffer)}/mo)`
          : `${formatINR(result.shockBuffer)} emergency`}.
      </p>
    </section>
  );
}
