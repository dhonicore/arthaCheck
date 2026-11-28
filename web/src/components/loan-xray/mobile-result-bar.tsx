"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { formatINR, formatPercent, type LoanResult } from "@/lib/math";
import { pressMotion } from "@/lib/motion-presets";
import { AnimatedFigure } from "./spring-figure";

export function useOutOfView(
  ref: React.RefObject<HTMLElement | null>,
  enabled: boolean,
): boolean {
  const [outOfView, setOutOfView] = React.useState(false);

  React.useEffect(() => {
    if (!enabled || !ref.current) {
      setOutOfView(false);
      return;
    }
    const node = ref.current;
    const observer = new IntersectionObserver(
      ([entry]) => setOutOfView(!entry.isIntersecting),
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, enabled]);

  return outOfView;
}

interface MobileResultBarProps {
  result: LoanResult | null;
  onTap: () => void;
}

export function MobileResultBar({ result, onTap }: MobileResultBarProps) {
  const reduceMotion = useReducedMotion();
  if (!result || result.trueApr === null) return null;

  return (
    <div
      className="fixed inset-x-3 z-20 mx-auto max-w-md xl:hidden"
      style={{ bottom: "max(12px, env(safe-area-inset-bottom))" }}
    >
      <motion.button
        type="button"
        data-testid="mobile-view-receipt"
        onClick={onTap}
        {...pressMotion(reduceMotion)}
        className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-[16px] bg-dark px-4 py-2.5 text-left text-light shadow-[0_2px_4px_rgba(15,20,17,0.2),0_18px_40px_-12px_rgba(15,20,17,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light/40"
        aria-label={`View full receipt. True APR ${formatPercent(result.trueApr)}. Cash in hand ${formatINR(result.netCash)}.`}
      >
        <span className="flex min-w-0 items-baseline gap-2.5">
          <span className="text-[10px] font-medium tracking-[0.1em] text-apr-muted uppercase">
            APR
          </span>
          <AnimatedFigure
            value={result.trueApr}
            precision={1}
            formatter={formatPercent}
            className="text-[15px] font-medium text-light"
          />
          <span className="text-dark-arrow" aria-hidden="true">
            ·
          </span>
          <span className="truncate text-[12px] text-dark-secondary">
            <AnimatedFigure value={result.netCash} formatter={formatINR} /> in hand
          </span>
        </span>
        <span className="shrink-0 text-[12px] font-medium">View receipt →</span>
      </motion.button>
    </div>
  );
}
