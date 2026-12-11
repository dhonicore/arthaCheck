"use client";

import { motion, useReducedMotion } from "motion/react";
import { AnimatedFigure } from "@/components/loan-xray/spring-figure";
import { JargonTooltip } from "@/components/ui/jargon-tooltip";
import { formatINR } from "@/lib/math";
import { formatFoirPercent, type SurvivalResult } from "@/lib/survival";
import { useLanguage } from "@/lib/i18n";

interface FoirMeterCardProps {
  result: SurvivalResult;
  instant?: boolean;
}

export function FoirMeterCard({ result, instant = false }: FoirMeterCardProps) {
  const { t } = useLanguage();
  const hasFoir = result.foir !== null;
  const clampedGauge =
    result.foir === null ? 0 : Math.min(100, Math.max(0, result.foir));
  const reduceMotion = useReducedMotion();

  const pillClasses =
    result.foirZone === "safe"
      ? "border-mint-border bg-mint-tint text-mint-ink"
      : result.foirZone === "caution"
        ? "border-amber-border bg-amber-tint text-amber-ink"
        : "border-danger-border bg-shock-tint text-danger";

  const barColor =
    result.foirZone === "safe"
      ? "bg-mint"
      : result.foirZone === "caution"
        ? "bg-amber"
        : "bg-danger";

  return (
    <motion.section
      aria-labelledby="foir-meter-heading"
      layout={!reduceMotion}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
      className="surface-card p-5 transition-colors duration-200 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p id="foir-meter-heading" className="eyebrow">
            <JargonTooltip
              term="FOIR"
              explanation={`Your ${formatINR(result.existingEmis)} existing EMI plus ${formatINR(result.newEmi)} new EMI is ${hasFoir ? `${result.foir?.toFixed(1)}%` : "undefined"} of your ${hasFoir ? formatINR(result.effectiveSalary) : "—"} take-home pay.`}
            />{" "}
            Debt-Load Meter
          </p>
          <p className="mt-1 text-[13px] text-muted-ink">
            {t("foir.explanation")}
          </p>
        </div>

        <motion.span
          key={result.foirZone}
          data-testid="foir-status-pill"
          data-zone={result.foirZone}
          initial={reduceMotion ? false : { opacity: 0.4, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          className={`inline-flex items-center rounded-pill border px-3 py-1.5 text-[12px] font-medium transition-colors duration-200 ${pillClasses}`}
        >
          {result.foirStatusLabel}
        </motion.span>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-1.5">
          {!hasFoir ? (
            <span className="font-serif text-[52px] leading-none tracking-[-0.03em] text-muted-ink sm:text-[64px]">
              —
            </span>
          ) : (
            <AnimatedFigure
              value={result.foir ?? 0}
              precision={1}
              instant={instant}
              formatter={(val) => `${formatFoirPercent(val)}%`}
              variant="serif"
              className="text-[52px] leading-none tracking-[-0.03em] text-ink sm:text-[64px]"
            />
          )}
          <span className="text-[13px] text-muted-ink">of take-home pay</span>
        </div>

        <p className="text-[13px] leading-relaxed text-label">
          <span className="tabular-figures">{formatINR(result.existingEmis)}</span> existing +{" "}
          <span className="tabular-figures">{formatINR(result.newEmi)}</span> new ={" "}
          <span className="tabular-figures font-medium text-ink">
            {formatINR(result.totalEmis)}/mo
          </span>{" "}
          on{" "}
          <span className="tabular-figures font-medium text-ink">
            {formatINR(result.effectiveSalary)}
          </span>
        </p>
      </div>

      <div className="mt-5">
        <div
          role="meter"
          aria-label="FOIR debt-load gauge"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={hasFoir ? Math.round(clampedGauge * 10) / 10 : undefined}
          aria-valuetext={result.foirStatusLabel}
          className="relative h-4 w-full overflow-hidden rounded-full bg-sandbox p-0.5"
        >
          {hasFoir && (
            <>
              <div className="grid h-full w-full grid-cols-[40fr_10fr_50fr] gap-0.5 overflow-hidden rounded-full opacity-30">
                <div className="bg-mint" />
                <div className="bg-amber" />
                <div className="bg-danger" />
              </div>
              <div
                className={`absolute inset-y-0.5 left-0.5 rounded-full transition-[width,background-color] duration-200 ${barColor}`}
                style={{ width: `calc(${clampedGauge}% - 4px)` }}
              />
            </>
          )}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 w-0.5 bg-ink/35"
            style={{ left: "40%" }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-y-0 w-0.5 bg-ink/35"
            style={{ left: "50%" }}
          />
        </div>

        <div className="tabular-figures mt-2 flex items-center justify-between text-[11px] text-muted-ink">
          <span>0%</span>
          <span>100%</span>
        </div>

        <div
          data-testid="foir-legend"
          className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-ink"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-mint" aria-hidden="true" />
            Safe under 40%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-amber" aria-hidden="true" />
            Tight 40–50%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-danger" aria-hidden="true" />
            Danger over 50%
          </span>
        </div>
      </div>
    </motion.section>
  );
}
