"use client";

import { motion, useReducedMotion } from "motion/react";
import { RotateCcw } from "lucide-react";
import { pressMotion } from "@/lib/motion-presets";
import { Slider } from "@/components/ui/slider";
import { formatINR } from "@/lib/math";
import { EXPENSE_PRESETS, formatSignedINR, type SurvivalResult } from "@/lib/survival";

interface StressSandboxProps {
  incomeChangePercent: number;
  unexpectedExpense: number;
  result: SurvivalResult;
  hapticCount: number;
  onIncomeChange: (percent: number) => void;
  onUnexpectedExpenseChange: (amount: number) => void;
  onPresetSelect: (amount: number) => void;
  onReset: () => void;
  onDragChange: (dragging: boolean) => void;
}

export function StressSandbox({
  incomeChangePercent,
  unexpectedExpense,
  result,
  hapticCount,
  onIncomeChange,
  onUnexpectedExpenseChange,
  onPresetSelect,
  onReset,
  onDragChange,
}: StressSandboxProps) {
  const isStressed = incomeChangePercent !== 0 || unexpectedExpense > 0;
  const incomeSign = incomeChangePercent > 0 ? "+" : "";
  const deltaSign = result.salaryDelta > 0 ? "+" : "";
  const reduceMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="stress-sandbox-heading"
      data-testid="stress-sandbox"
      data-haptic-count={hapticCount}
      className="rounded-card border border-hairline bg-sandbox p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Live Stress Sandbox</p>
          <h2
            id="stress-sandbox-heading"
            className="mt-1 font-serif text-[26px] leading-[1.1] text-ink sm:text-[30px]"
          >
            What-if stress sliders
          </h2>
          <p className="mt-1 text-[13px] text-muted-ink">
            Drag to simulate an income dip or unexpected monthly bill at 60fps.
          </p>
          {/* Mobile proximity readout: while dragging, results update here so the
              thumb and its outcome stay on one screen. Static text (no tween) for
              zero lag; tabular numerals prevent jitter. */}
          <dl className="tabular-figures mt-4 grid grid-cols-3 gap-2 rounded-[12px] border border-hairline bg-surface p-3 text-center xl:hidden">
            <div className="min-w-0">
              <dt className="truncate text-[10px] font-medium tracking-[0.06em] text-muted-ink uppercase">
                Planned
              </dt>
              <dd className="mt-0.5 truncate text-[14px] font-semibold text-ink">
                {formatSignedINR(result.plannedSurplus)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="truncate text-[10px] font-medium tracking-[0.06em] text-muted-ink uppercase">
                Real-world
              </dt>
              <dd className="mt-0.5 truncate text-[14px] font-semibold text-ink">
                {formatSignedINR(result.realWorldSurplus)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="truncate text-[10px] font-medium tracking-[0.06em] text-muted-ink uppercase">
                Shock
              </dt>
              <dd
                className={`mt-0.5 truncate text-[14px] font-semibold ${result.shockSurplus < 0 ? "text-danger-bright" : "text-ink"}`}
              >
                {formatSignedINR(result.shockSurplus)}
              </dd>
            </div>
          </dl>
        </div>

        {isStressed && (
          <motion.button
            type="button"
            onClick={onReset}
            {...pressMotion(reduceMotion)}
            className="inline-flex min-h-12 items-center gap-2 rounded-pill border border-hairline bg-surface px-4 text-[12px] font-medium text-ink transition-colors hover:bg-field focus-visible:outline-none"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reset sliders
          </motion.button>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Slider 1 — Income Change (-20% to +20%) */}
        <div className="rounded-[16px] border border-hairline bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="slider-income-change" className="text-[13px] font-medium text-label">
              Income Change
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
              id="slider-income-change"
              aria-label="Income Change"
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
            <span>0% (Base {formatINR(result.baseSalary)})</span>
            <span>+20%</span>
          </div>
        </div>

        {/* Slider 2 — Unexpected Monthly Expense (₹0 to +₹15,000) */}
        <div className="rounded-[16px] border border-hairline bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="slider-unexpected-expense"
              className="text-[13px] font-medium text-label"
            >
              Unexpected Monthly Expense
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
              id="slider-unexpected-expense"
              aria-label="Unexpected Monthly Expense"
              min={0}
              max={15_000}
              step={500}
              value={[unexpectedExpense]}
              onValueChange={(vals) => onUnexpectedExpenseChange(vals[0] ?? 0)}
              className="min-h-12 touch-pan-y [&_[data-slot=slider-range]]:bg-ink [&_[data-slot=slider-thumb]]:size-6 [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-ink [&_[data-slot=slider-thumb]]:bg-surface [&_[data-slot=slider-thumb]]:after:-inset-3 [&_[data-slot=slider-track]]:h-2 [&_[data-slot=slider-track]]:bg-field-border"
            />
          </div>

          <div className="tabular-figures flex items-center justify-between text-[11px] text-muted-ink">
            <span>₹0</span>
            <span>+₹7,500</span>
            <span>+₹15,000</span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-divider pt-3">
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
                      : "border-hairline bg-sandbox/70 text-ink hover:bg-sandbox"
                  }`}
                >
                  {preset.label}
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
