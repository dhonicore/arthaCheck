"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { formatINR, formatPercent, type LoanResult } from "@/lib/math";
import { drawerMotion, pressMotion } from "@/lib/motion-presets";
import { AnimatedFigure } from "./spring-figure";
import { CtaArrow } from "@/components/ui/cta-arrow";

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
  const [inputFocused, setInputFocused] = React.useState(false);
  const [blocked, setBlocked] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(false);

  // Hide while typing: the bar overlapped form fields and the keyboard.
  // Focus in a text field means the full APR card intent is data entry,
  // not navigation — so the summary yields.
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

  // Never obstruct controls, even unfocused: if any text input sits where
  // the fixed bar would paint (bottom 96px), the bar yields. Scroll/resize
  // re-checks so rapid scrolling stays interruptible and immediate.
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    let frame = 0;
    const check = () => {
      frame = 0;
      const limit = window.innerHeight - 96;
      const inputs = document.querySelectorAll(
        '#panel-manual input, #panel-manual textarea, #panel-scan textarea, #panel-scan input',
      );
      let covered = false;
      inputs.forEach((el) => {
        const rect = (el as HTMLElement).getBoundingClientRect();
        if (rect.bottom > limit && rect.top < window.innerHeight) covered = true;
      });
      // Avoid re-renders (and layout-animation restarts) when nothing changed.
      setBlocked((previous) => (previous === covered ? previous : covered));
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(check);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Reset dismiss on new figures; parent keeps same component instance.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  React.useEffect(() => setDismissed(false), [result?.trueApr, result?.netCash]);

  const visible =
    Boolean(result && result.trueApr !== null) && !inputFocused && !blocked && !dismissed;
  const apr = result?.trueApr ?? null;
  const cash = result?.netCash ?? null;

  return (
    <AnimatePresence initial={false}>
      {visible && apr !== null && cash !== null && (
        <div
          className="fixed inset-x-3 z-20 mx-auto max-w-md xl:hidden"
          style={{ bottom: "max(12px, env(safe-area-inset-bottom))" }}
        >
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
            transition={reduceMotion ? { duration: 0 } : drawerMotion(reduceMotion).transition}
            className="flex min-h-[58px] w-full items-center justify-between gap-2 rounded-[16px] bg-dark px-2 py-2.5 pl-4 text-left text-light shadow-[0_2px_4px_rgba(15,20,17,0.2),0_18px_40px_-12px_rgba(15,20,17,0.5)]"
          >
            <motion.button
              type="button"
              data-testid="mobile-view-receipt"
              onClick={onTap}
              {...pressMotion(reduceMotion)}
              className="group flex min-w-0 flex-1 items-baseline gap-2.5 rounded-[10px] py-2 outline-none focus-visible:ring-2 focus-visible:ring-light/40"
              aria-label={`View full receipt. True APR ${formatPercent(apr)}. Cash in hand ${formatINR(cash)}.`}
            >
              <span className="text-[10px] font-medium tracking-[0.1em] text-apr-muted uppercase">
                APR
              </span>
              <AnimatedFigure
                value={apr}
                precision={1}
                formatter={formatPercent}
                className="text-[15px] font-medium text-light"
              />
              <span className="text-dark-arrow" aria-hidden="true">
                ·
              </span>
              <span className="truncate text-[12px] text-dark-secondary">
                <AnimatedFigure value={cash} formatter={formatINR} /> in hand
              </span>
              <span className="shrink-0 text-[12px] font-medium">View receipt <CtaArrow /></span>
            </motion.button>
            <button
              type="button"
              aria-label="Dismiss APR summary"
              onClick={() => setDismissed(true)}
              className="flex size-12 shrink-0 items-center justify-center rounded-full text-dark-secondary outline-none hover:text-light focus-visible:ring-2 focus-visible:ring-light/40"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
