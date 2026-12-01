"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatINR, formatPercent, type LoanResult } from "@/lib/math";
import { checkPopMotion } from "@/lib/motion-presets";
import {
  compareOffers,
  formatCostPerHundred,
  type OfferComparison,
} from "@/lib/comparison";

function displayPercent(value: number | null): string {
  return value === null ? "—" : formatPercent(value);
}

interface KfsDiffSummaryProps {
  left: LoanResult;
  right: LoanResult;
  leftLabel?: string;
  rightLabel?: string;
}

interface Metric {
  key: string;
  label: string;
  left: string;
  right: string;
  lower?: "left" | "right" | null;
}

function LowerAprBadge({ side, slot }: { side: "left" | "right"; slot: "head" | "row" }) {
  const reduceMotion = useReducedMotion();
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={`lower-apr-${side}`}
        layoutId={`lower-apr-badge-${slot}`}
        layout={!reduceMotion}
        {...checkPopMotion(reduceMotion)}
        className="inline-flex items-center rounded-pill bg-mint-tint px-2.5 py-[3px] text-[12px] font-medium text-mint-ink"
      >
        Lower APR
      </motion.span>
    </AnimatePresence>
  );
}

export function KfsDiffSummary({
  left,
  right,
  leftLabel = "Offer A",
  rightLabel = "Offer B",
}: KfsDiffSummaryProps) {
  const comparison: OfferComparison = compareOffers(left, right, {
    left: leftLabel,
    right: rightLabel,
  });
  const lowerPay: "left" | "right" =
    left.totalPayback <= right.totalPayback ? "left" : "right";
  const lowerPayLabel = lowerPay === "left" ? leftLabel : rightLabel;
  const lowerAprLabel =
    comparison.lowerApr === null
      ? null
      : comparison.lowerApr === "left"
        ? leftLabel
        : rightLabel;
  const splitVerdict =
    comparison.lowerApr !== null && comparison.lowerApr !== lowerPay;

  const metrics: Metric[] = [
    {
      key: "apr",
      label: "True APR",
      left: displayPercent(left.trueApr),
      right: displayPercent(right.trueApr),
      lower: comparison.lowerApr,
    },
    {
      key: "cost",
      label: "Interest + fees per ₹100",
      left: formatCostPerHundred(comparison.left.costPerHundred),
      right: formatCostPerHundred(comparison.right.costPerHundred),
    },
    {
      key: "cash",
      label: "Cash in hand",
      left: formatINR(left.netCash),
      right: formatINR(right.netCash),
    },
    {
      key: "payback",
      label: "Total you pay back",
      left: formatINR(left.totalPayback),
      right: formatINR(right.totalPayback),
    },
    {
      key: "foreclosure",
      label: "Foreclosure penalty",
      left: formatINR(left.foreclosurePenalty),
      right: formatINR(right.foreclosurePenalty),
    },
  ];

  return (
    <section aria-labelledby="comparison-heading" className="space-y-6">
      <p className="sr-only" aria-live="polite">
        {comparison.headline}
      </p>

      <header className="max-w-[760px]">
        <p className="eyebrow">KFS Diff</p>
        <h2
          id="comparison-heading"
          className="mt-0.5 font-serif text-[40px] leading-[1.05] tracking-[-0.02em] text-ink sm:text-[52px]"
        >
          {comparison.higherLabel &&
          comparison.displayedAprGap !== null &&
          !comparison.sameApr ? (
            <>
              {comparison.higherLabel} costs{" "}
              <em className="italic">
                {comparison.displayedAprGap.toFixed(1)} percentage points
              </em>{" "}
              more.
            </>
          ) : (
            comparison.headline
          )}
        </h2>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 text-[14px] leading-relaxed text-muted-ink">
          <span>
            {leftLabel}{" "}
            <span className="tabular-figures font-medium text-ink">
              {formatCostPerHundred(comparison.left.costPerHundred)}
            </span>{" "}
            per ₹100 received
          </span>
          <span>
            {rightLabel}{" "}
            <span className="tabular-figures font-medium text-ink">
              {formatCostPerHundred(comparison.right.costPerHundred)}
            </span>{" "}
            per ₹100 received
          </span>
        </div>
      </header>

      <div className="surface-card overflow-hidden">
        <div className="hidden grid-cols-[1.6fr_1fr_1fr] items-center gap-0 px-8 py-[18px] sm:grid">
          <span className="sr-only">Metric</span>
          <span className="flex flex-wrap items-center gap-1.5 text-left text-[13px] font-medium text-label">
            {leftLabel}
            {comparison.lowerApr === "left" && (
              <span className="hidden sm:inline-flex">
                <LowerAprBadge side="left" slot="head" />
              </span>
            )}
          </span>
          <span className="flex flex-wrap items-center gap-1.5 text-left text-[13px] font-medium text-label">
            {rightLabel}
            {comparison.lowerApr === "right" && (
              <span className="hidden sm:inline-flex">
                <LowerAprBadge side="right" slot="head" />
              </span>
            )}
          </span>
        </div>

        {metrics.map((metric) => {
          const isApr = metric.key === "apr";
          const leftLower = isApr && metric.lower === "left";
          const rightLower = isApr && metric.lower === "right";
          return (
            <div
              key={metric.key}
              className="grid gap-3 border-t border-divider px-5 py-4 sm:grid-cols-[1.6fr_1fr_1fr] sm:items-center sm:gap-0 sm:px-8 sm:py-4"
            >
              <p className="text-left text-[14px] font-normal text-label sm:text-[16px]">{metric.label}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 sm:block sm:justify-start">
                <span className="text-[12px] text-muted-ink sm:hidden">{leftLabel}</span>
                <span className="flex flex-wrap items-center gap-2 text-left">
                  <span
                    className={
                      isApr
                        ? `font-serif text-[40px] leading-none tracking-[-0.03em] tabular-nums sm:text-[44px] ${
                            leftLower ? "text-mint-ink" : "text-ink"
                          }`
                        : "tabular-figures text-left text-[16px] font-normal text-ink"
                    }
                  >
                    {metric.left}
                  </span>
                  {leftLower && (
                    <span className="sm:hidden">
                      <LowerAprBadge side="left" slot="row" />
                    </span>
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 sm:block sm:justify-start">
                <span className="text-[12px] text-muted-ink sm:hidden">{rightLabel}</span>
                <span className="flex flex-wrap items-center gap-2 text-left">
                  <span
                    className={
                      isApr
                        ? `font-serif text-[40px] leading-none tracking-[-0.03em] tabular-nums sm:text-[44px] ${
                            rightLower ? "text-mint-ink" : "text-ink"
                          }`
                        : "tabular-figures text-left text-[16px] font-normal text-ink"
                    }
                  >
                    {metric.right}
                  </span>
                  {rightLower && (
                    <span className="sm:hidden">
                      <LowerAprBadge side="right" slot="row" />
                    </span>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="max-w-[680px] text-[12px] leading-[1.6] text-muted-ink">
        {splitVerdict && lowerAprLabel ? (
          <>
            {lowerAprLabel} has the lower yearly rate, but {lowerPayLabel} asks for less overall —
            a longer tenure can mean a smaller rate with a bigger total. Cash in hand and total
            payback are shown for context, not ranked.
          </>
        ) : (
          <>
            APR is the annualised monthly rate on the cash you actually receive. Cash in hand and
            total payback are shown for context, not ranked.
          </>
        )}
      </p>
    </section>
  );
}
