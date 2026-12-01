"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Info } from "lucide-react";
import { iconSwapMotion, pressMotion, TAB_INDICATOR_SPRING } from "@/lib/motion-presets";
import { AnimatedFigure } from "@/components/loan-xray/spring-figure";
import { formatINR } from "@/lib/math";
import {
  buildShockWarning,
  formatSignedINR,
  formatSurvivalCopy,
  type ShockMode,
  type SurvivalResult,
} from "@/lib/survival";

interface SurvivalCardsProps {
  result: SurvivalResult;
  onShockModeChange: (mode: ShockMode) => void;
  instant?: boolean;
}

export function SurvivalCards({
  result,
  onShockModeChange,
  instant = false,
}: SurvivalCardsProps) {
  const plannedCopy = formatSurvivalCopy(result.plannedSurplus);
  const realCopy = formatSurvivalCopy(result.realWorldSurplus);
  const shockCopy = formatSurvivalCopy(result.shockSurplus);
  const reduceMotion = useReducedMotion();

  return (
    <section aria-labelledby="survival-cards-heading" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p id="survival-cards-heading" className="eyebrow">
            3-State Monthly Cashflow Survival
          </p>
          <p className="mt-1 text-[13px] text-muted-ink">
            What actually remains at month-end across paper, real-world and emergency months.
          </p>
        </div>

        <div
          role="group"
          aria-label="Shock month buffer mode"
          className="inline-flex gap-1 rounded-[12px] bg-tab-track p-1"
        >
          <motion.button
            type="button"
            onClick={() => onShockModeChange("emergency_5000")}
            aria-pressed={result.shockMode === "emergency_5000"}
            {...pressMotion(reduceMotion)}
            className={`relative inline-flex min-h-12 items-center rounded-[9px] px-3 text-[12px] transition-colors focus-visible:outline-none ${
              result.shockMode === "emergency_5000"
                ? "font-medium text-ink"
                : "text-muted-ink hover:text-ink"
            }`}
          >
            {result.shockMode === "emergency_5000" && (
              <motion.span
                layoutId="shock-mode-indicator"
                aria-hidden="true"
                className="absolute inset-0 rounded-[9px] bg-surface shadow-[var(--shadow-subtle)]"
                transition={reduceMotion ? { duration: 0 } : TAB_INDICATOR_SPRING}
              />
            )}
            <span className="relative z-10">₹5,000 Emergency</span>
          </motion.button>
          <motion.button
            type="button"
            onClick={() => onShockModeChange("pay_drop_10")}
            aria-pressed={result.shockMode === "pay_drop_10"}
            {...pressMotion(reduceMotion)}
            className={`relative inline-flex min-h-12 items-center rounded-[9px] px-3 text-[12px] transition-colors focus-visible:outline-none ${
              result.shockMode === "pay_drop_10"
                ? "font-medium text-ink"
                : "text-muted-ink hover:text-ink"
            }`}
          >
            {result.shockMode === "pay_drop_10" && (
              <motion.span
                layoutId="shock-mode-indicator"
                aria-hidden="true"
                className="absolute inset-0 rounded-[9px] bg-surface shadow-[var(--shadow-subtle)]"
                transition={reduceMotion ? { duration: 0 } : TAB_INDICATOR_SPRING}
              />
            )}
            <span className="relative z-10">10% Pay Drop</span>
          </motion.button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Card 1 — Planned Month */}
        <motion.article
          data-testid="survival-card-planned"
          layout={!reduceMotion}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          className="surface-card flex flex-col justify-between p-5"
        >
          <div>
            <h3 className="text-[14px] font-semibold text-ink">Planned Month</h3>
            <p className="mt-1 text-[12px] text-muted-ink">Your ideal paper budget</p>

            <div className="mt-4 flex flex-wrap items-baseline gap-2">
              <AnimatedFigure
                value={result.plannedSurplus}
                formatter={formatSignedINR}
                instant={instant}
                className={`text-[28px] font-semibold tracking-[-0.02em] ${
                  plannedCopy.isNegative ? "text-danger-bright" : "text-ink"
                }`}
              />
              <span
                className={`text-[13px] font-medium ${
                  plannedCopy.isNegative ? "text-danger-bright" : "text-mint-ink"
                }`}
              >
                {plannedCopy.suffix}
              </span>
            </div>
          </div>

          <p className="mt-4 border-t border-divider pt-3 font-mono text-[11.5px] leading-relaxed text-muted-ink tabular-nums">
            {formatINR(result.effectiveSalary)} salary − ({formatINR(result.expenses)} bills +{" "}
            {formatINR(result.totalEmis)} EMIs
            {result.includePlannedSavings ? ` + ${formatINR(result.savingsApplied)} savings` : ""}
            {result.unexpectedExpense > 0
              ? ` + ${formatINR(result.unexpectedExpense)} shock`
              : ""}
            )
          </p>
        </motion.article>

        {/* Card 2 — Real-World Month (+15% UPI Spend) */}
        <motion.article
          data-testid="survival-card-real"
          layout={!reduceMotion}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          className="surface-card flex flex-col justify-between p-5"
        >
          <div>
            <h3 className="text-[14px] font-semibold text-ink">
              Real-World Month (+15% UPI Spend)
            </h3>
            <p className="mt-1 text-[12px] text-muted-ink">
              Accounts for untracked daily micro-expenses
            </p>

            <div className="mt-4 flex flex-wrap items-baseline gap-2">
              <AnimatedFigure
                value={result.realWorldSurplus}
                formatter={formatSignedINR}
                instant={instant}
                className={`text-[28px] font-semibold tracking-[-0.02em] ${
                  realCopy.isNegative ? "text-danger-bright" : "text-ink"
                }`}
              />
              <span
                className={`text-[13px] font-medium ${
                  realCopy.isNegative ? "text-danger-bright" : "text-amber-ink"
                }`}
              >
                {realCopy.suffix}
              </span>
            </div>
          </div>

          <p className="mt-4 border-t border-divider pt-3 font-mono text-[11.5px] leading-relaxed text-muted-ink tabular-nums">
            Deducts {formatINR(result.upiLeakage)}/mo (15% of {formatINR(result.expenses)} living
            bills)
          </p>
        </motion.article>

        {/* Card 3 — Shock Month (₹5,000 Emergency / 10% Pay Drop) */}
        <motion.article
          data-testid="survival-card-shock"
          layout={!reduceMotion}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ backgroundColor: "var(--shock-tint)" }}
          className="flex flex-col justify-between rounded-card border border-danger-border bg-shock-tint p-5 shadow-card transition-colors duration-200"
        >
          <div>
            <h3 className="text-[14px] font-semibold text-ink">
              {result.shockMode === "pay_drop_10"
                ? "Shock Month (10% Pay Drop)"
                : "Shock Month (₹5,000 Emergency)"}
            </h3>
            <p className="mt-1 text-[12px] text-label">
              {result.shockMode === "pay_drop_10"
                ? `Models a 10% pay drop (−${formatINR(result.shockBuffer)}/mo)`
                : "Models a sudden ₹5,000 emergency"}
            </p>

            <div className="mt-4 flex flex-wrap items-baseline gap-2">
              <AnimatedFigure
                value={result.shockSurplus}
                formatter={formatSignedINR}
                instant={instant}
                className={`text-[28px] font-semibold tracking-[-0.02em] ${
                  shockCopy.isNegative ? "text-danger-bright" : "text-ink"
                }`}
              />
              <span
                style={{ color: shockCopy.isNegative ? "var(--danger-bright)" : undefined }}
                className={`text-[13px] font-medium ${
                  shockCopy.isNegative ? "text-danger-bright" : "text-mint-ink"
                }`}
              >
                {shockCopy.suffix}
              </span>
            </div>
          </div>

          <div
            className={`mt-4 flex items-start gap-2 border-t pt-3 text-[12px] leading-relaxed transition-colors duration-200 ${
              result.shockBounceRisk
                ? "border-danger-border text-danger-bright"
                : "border-hairline text-label"
            }`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={result.shockBounceRisk ? "warn" : "info"}
                {...iconSwapMotion(reduceMotion)}
                className="mt-0.5 flex shrink-0 items-center"
                aria-hidden="true"
              >
                {result.shockBounceRisk ? (
                  <AlertTriangle className="size-4" />
                ) : (
                  <Info className="size-4" />
                )}
              </motion.span>
            </AnimatePresence>
            <p data-testid="shock-cibil-warning">{buildShockWarning(result.shockSurplus)}</p>
          </div>
        </motion.article>
      </div>
    </section>
  );
}
