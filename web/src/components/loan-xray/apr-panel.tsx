"use client";

import { ArrowRight } from "lucide-react";
import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { expandMotion, pressMotion } from "@/lib/motion-presets";
import { AnimatedFigure } from "./spring-figure";
import { AprTiltCard } from "./apr-tilt-card";
import { CtaArrow } from "@/components/ui/cta-arrow";
import { JargonTooltip } from "@/components/ui/jargon-tooltip";
import { formatINR, formatPercent, type LoanResult } from "@/lib/math";
import { advertisedRateGap, haircutRatios, type ReceiptInputs } from "@/lib/receipt";
import { DURATION_SLOW_MS, DURATION_SLOW_SECONDS, MOTION_EASE, SHARED_APR_SPRING } from "@/lib/motion";

const QUOTED_RATE = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** One-shot signature reveal, keyed by figures+quote. Survives Back navigation
 *  within the tab so the count-up never replays for the same loan. */
const revealedAprKeys = new Set<string>();

function aprRevealKey(
  inputs: ReceiptInputs,
  advertisedRate: number | null,
  trueApr: number | null,
): string | null {
  if (trueApr === null || advertisedRate == null || !(advertisedRate > 0)) return null;
  return [inputs.principal, inputs.emi, inputs.tenure, inputs.deductions, advertisedRate, trueApr.toFixed(2)].join("|");
}

function prefersReducedMotionNow(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface AprPanelProps {
  result: LoanResult | null;
  fieldsReady: boolean;
  inputs: ReceiptInputs;
  advertisedRate: number | null;
  onOpenReceipt?: () => void;
  variant?: "live" | "receipt";
  className?: string;
  /** Honest placeholder copy while figures are missing or unconfirmed. */
  emptyMessage?: string;
  /** Shared identity between the entry hero and the receipt APR card. */
  layoutId?: string;
  /** Freezes the hero's 3D layers while layout projection drives the move. */
  transitionLocked?: boolean;
  onSharedLayoutComplete?: () => void;
}

export function AprPanel({
  result,
  fieldsReady,
  inputs,
  advertisedRate,
  onOpenReceipt,
  variant = "live",
  className,
  emptyMessage,
  layoutId,
  transitionLocked = false,
  onSharedLayoutComplete,
}: AprPanelProps) {
  const reduceMotion = useReducedMotion();
  const aprKnown = Boolean(fieldsReady && result && result.trueApr !== null);
  const trueApr = result?.trueApr ?? null;
  const gap = advertisedRateGap(trueApr, advertisedRate);
  const barRatios = haircutRatios(inputs.principal, inputs.deductions);
  const barVisible = fieldsReady && !barRatios.clamped;

  // Signature reveal: count up once from the quoted rate to the calculated
  // APR, then reveal the deduction bar. Skipped when the quoted rate is
  // unknown, under reduced motion, or for an already-revealed loan (Back
  // navigation replays nothing). The final value is announced immediately.
  const revealKey = aprKnown ? aprRevealKey(inputs, advertisedRate, trueApr) : null;
  const [countFrom, setCountFrom] = React.useState<number | null>(() => {
    if (revealKey === null || revealedAprKeys.has(revealKey) || prefersReducedMotionNow()) {
      if (revealKey !== null) revealedAprKeys.add(revealKey);
      return null;
    }
    return advertisedRate as number;
  });
  const [barRevealed, setBarRevealed] = React.useState(() => countFrom === null);

  React.useEffect(() => {
    if (countFrom === null || revealKey === null) return;
    const start = window.requestAnimationFrame(() => setCountFrom(null));
    const reveal = window.setTimeout(() => {
      revealedAprKeys.add(revealKey);
      setBarRevealed(true);
    }, DURATION_SLOW_MS + 80);
    return () => {
      window.cancelAnimationFrame(start);
      window.clearTimeout(reveal);
    };
    // Runs once per mount for a fresh reveal; later figure edits tween locally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gapSentence = (() => {
    if (!fieldsReady) {
      return (
        emptyMessage ?? "Enter the loan amount, monthly EMI and tenure to see the true cost."
      );
    }
    if (!result || result.trueApr === null) {
      return result?.aprError?.message ?? "The true cost is unavailable for these figures.";
    }
    if (gap === null) {
      return "Add the advertised rate to compare it with the true cost.";
    }
    if (Math.abs(gap) < 0.05) {
      return `In line with the ${QUOTED_RATE.format(advertisedRate as number)}% you were quoted.`;
    }
    if (gap > 0) {
      return (
        <>
          <span className="font-semibold">{gap.toFixed(1)} percentage points</span> above the{" "}
          {QUOTED_RATE.format(advertisedRate as number)}% you were quoted.
        </>
      );
    }
    return (
      <>
        <span className="font-semibold">{Math.abs(gap).toFixed(1)} percentage points</span> below
        the {QUOTED_RATE.format(advertisedRate as number)}% you were quoted.
      </>
    );
  })();

  const gapIsCaution = Boolean(
    fieldsReady &&
      (!result || result.trueApr === null || (gap !== null && gap > 0.05)),
  );

  const hasDeductions = barRatios.deductionsPercent > 0;
  // A deliberately empty placeholder explains the gate; an empty haircut bar
  // would imply figures that do not exist yet.
  const showBar = fieldsReady || emptyMessage === undefined;

  const card = (
    <AprTiltCard
      className={layoutId ? undefined : className}
      active
      paused={transitionLocked}
    >
      {({ figureStyle, infoStyle, glareBackground, glareOpacity }) => (
        <motion.section
          aria-labelledby="true-apr-heading"
          layout={!reduceMotion}
          transition={reduceMotion ? { duration: 0 } : SHARED_APR_SPRING}
          className={`dark-card relative overflow-hidden ${aprKnown ? "p-[22px] sm:p-9" : "p-6 sm:p-7"}`}
        >
          <motion.div style={figureStyle} className="will-change-transform">
            <p
              id="true-apr-heading"
              className="text-[12px] font-medium leading-4 uppercase tracking-[0.12em] text-apr-muted"
            >
              <JargonTooltip
                term="True APR"
                explanation={`On ${fieldsReady ? formatINR(inputs.principal) : "—"} sanctioned, ${fieldsReady && result ? formatINR(result.netCash) : "—"} reaches your bank. ${fieldsReady ? formatINR(inputs.emi) : "—"} a month for ${fieldsReady ? inputs.tenure : "—"} months makes True APR ${aprKnown ? `${result?.trueApr?.toFixed(1)}%` : "—"} on that cash — the RBI KFS convention of monthly IRR × 12, not a compounded yield.${result?.effectiveAnnualYield != null ? ` Compounded monthly, the effective annual yield is ${result.effectiveAnnualYield.toFixed(1)}%.` : ""}`}
              />
            </p>

            <div className="mt-2.5 mb-3.5 flex items-baseline gap-1.5 sm:mt-3.5 sm:mb-[18px]">
              {aprKnown ? (
                <>
                  <AnimatedFigure
                    value={countFrom ?? (trueApr as number)}
                    precision={1}
                    formatter={(value) => value.toFixed(1)}
                    variant="serif"
                    ariaLabel={formatPercent(trueApr as number)}
                    className="text-[76px] leading-[1.1] tracking-[-0.04em] text-light sm:text-[120px]"
                  />
                  <span className="font-serif text-[30px] leading-none text-apr-muted sm:text-[48px]">%</span>
                </>
              ) : (
                <span
                  aria-label="True APR unavailable"
                  className="font-serif text-[64px] leading-none tracking-[-0.04em] text-apr-muted sm:text-[72px]"
                >
                  —
                </span>
              )}
            </div>
          </motion.div>

          <motion.div style={infoStyle} className="will-change-transform">
            <p
              className={`min-h-[41px] max-w-[310px] text-[14px] leading-[1.5] sm:min-h-[44px] sm:text-[16px] ${
                gapIsCaution ? "text-amber-solid" : "text-dark-secondary"
              }`}
            >
              {gapSentence}
            </p>

            {showBar && (
              <motion.div
                initial={false}
                animate={{ opacity: barRevealed ? 1 : 0 }}
                transition={{ duration: DURATION_SLOW_SECONDS, ease: MOTION_EASE }}
                aria-hidden={!barRevealed}
                inert={!barRevealed}
              >
                <div className="mt-6 sm:mt-8">
                  <div
                    role="img"
                    aria-label={
                      barVisible
                        ? `Cash credited ${barRatios.creditedPercent} percent, upfront deductions ${barRatios.deductionsPercent} percent`
                        : "Haircut bar unavailable until valid loan figures are entered"
                    }
                    className="flex h-2 w-full gap-[3px] overflow-hidden rounded-full bg-light/[0.08]"
                  >
                    {barVisible && (
                      <>
                        <div
                          className={`h-full bg-mint motion-standard transition-[flex-grow] ${
                            hasDeductions ? "rounded-l-full rounded-r-[4px]" : "rounded-full"
                          }`}
                          style={{ flexGrow: barRatios.creditedPercent, flexBasis: 0 }}
                        />
                        {hasDeductions && (
                          <div
                            className="h-full rounded-l-[4px] rounded-r-full bg-amber-solid motion-standard transition-[flex-grow]"
                            style={{ flexGrow: barRatios.deductionsPercent, flexBasis: 0 }}
                          />
                        )}
                      </>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[12px] text-apr-muted sm:mt-3 sm:text-[13px]">
                    <span>Reaches your bank</span>
                    <JargonTooltip
                      bare
                      term="Deducted"
                      className="text-[12px] sm:text-[13px]"
                      explanation={
                        fieldsReady && result && inputs.deductions > 0
                          ? `Upfront deductions of ${formatINR(inputs.deductions)} are taken before disbursal, so ${formatINR(result.netCash)} reaches your bank.`
                          : "Nothing is deducted upfront for these figures, so the full sanctioned amount reaches your bank."
                      }
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {variant === "live" && (
              <AnimatePresence initial={false}>
                {aprKnown && (
                  <motion.div
                    key="apr-live-metrics"
                    {...expandMotion(reduceMotion)}
                    className="overflow-hidden"
                  >
                    <dl className="mt-7 grid grid-cols-2 gap-4 border-t border-white/10 pt-6">
                      <div className="min-w-0">
                        <dt className="text-[12px] text-apr-muted">Cash in hand</dt>
                        <dd className="mt-1.5 truncate text-[20px] font-medium text-light">
                          {fieldsReady && result ? (
                            <AnimatedFigure value={result.netCash} formatter={formatINR} />
                          ) : (
                            <span className="tabular-figures">—</span>
                          )}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-[12px] text-apr-muted">You pay back</dt>
                        <dd className="mt-1.5 truncate text-[20px] font-medium text-light">
                          {fieldsReady && result ? (
                            <AnimatedFigure value={result.totalPayback} formatter={formatINR} />
                          ) : (
                            <span className="tabular-figures">—</span>
                          )}
                        </dd>
                      </div>
                    </dl>

                    <motion.button
                      type="button"
                      data-testid="see-full-receipt"
                      onClick={onOpenReceipt}
                      disabled={!fieldsReady}
                      {...pressMotion(reduceMotion)}
                      className="group mt-7 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-light text-[15px] font-medium text-light-ink transition-colors hover:bg-light-hover focus-visible:border-light focus-visible:ring-2 focus-visible:ring-light/30 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      See full receipt
                      <CtaArrow>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </CtaArrow>
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </motion.div>

          <motion.div
            aria-hidden="true"
            style={{ background: glareBackground, opacity: glareOpacity }}
            className="pointer-events-none absolute inset-0"
          />
        </motion.section>
      )}
    </AprTiltCard>
  );

  if (!layoutId) return card;

  return (
    <motion.div
      layoutId={layoutId}
      layout={!reduceMotion}
      data-testid="apr-shared-card"
      className={className}
      style={{ borderRadius: "var(--radius-hero)" }}
      transition={reduceMotion ? { duration: 0 } : SHARED_APR_SPRING}
      onLayoutAnimationComplete={onSharedLayoutComplete}
    >
      {card}
    </motion.div>
  );
}
