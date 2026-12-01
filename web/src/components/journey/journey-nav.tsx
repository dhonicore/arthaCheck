"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { pressMotion } from "@/lib/motion-presets";

export type JourneyStep = 1 | 2 | 3 | 4;

export interface JourneyNavProps {
  current: JourneyStep;
  /** Step 1 complete: loan figures verified and math can run. */
  hasLoan: boolean;
  /** Step 2 complete: audit findings reviewed (or audit available). */
  hasAudit?: boolean;
  onGoStep?: (step: JourneyStep) => void;
  hrefForStep?: (step: JourneyStep) => string | null;
}

/**
 * Human journey index: four plain questions, one dominant position.
 * Backward navigation never clears entered information (callers keep state);
 * forward navigation to affordability is disabled until mandatory
 * verification passes (`hasLoan`). Optional steps (compare loans) are
 * reachable but never required.
 */
const STEPS: { id: JourneyStep; title: string; hint: string }[] = [
  { id: 1, title: "What you pay", hint: "Cost" },
  { id: 2, title: "Anything to check", hint: "Warnings" },
  { id: 3, title: "Can you afford it", hint: "Budget" },
  { id: 4, title: "What to do next", hint: "Next" },
];

export function JourneyNav({ current, hasLoan, hasAudit = false, onGoStep, hrefForStep }: JourneyNavProps) {
  const reduceMotion = useReducedMotion();

  const canGo = (step: JourneyStep): boolean => {
    if (step <= current) return true;
    // Never bypass mandatory verification: affordability and next steps
    // require verified loan figures.
    if ((step === 3 || step === 4) && !hasLoan) return false;
    // Step 2 without an audit can still be visited (manual path shows
    // receipt first); only gate 3/4.
    return true;
  };

  return (
    <nav
      aria-label="Your progress: four questions"
      className="mb-6 overflow-x-auto"
    >
      <ol className="grid min-w-0 grid-cols-2 gap-1.5 sm:flex sm:items-stretch sm:gap-2">
        {STEPS.map((step, index) => {
          const done =
            step.id < current || (step.id === 1 && hasLoan && current > 1) || (step.id === 2 && hasAudit && current > 2);
          const active = step.id === current;
          const enabled = canGo(step.id);
          const href = hrefForStep?.(step.id) ?? null;
          const content = (
            <>
              <span
                aria-hidden="true"
                className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${
                  done
                    ? "bg-mint text-light-ink"
                    : active
                      ? "bg-ink text-on-ink"
                      : "border border-border-strong bg-surface text-muted-ink"
                }`}
              >
                {done ? <Check className="size-3" /> : step.id}
              </span>
              <span className="min-w-0">
                <span
                  className={`block truncate text-[12px] leading-tight sm:text-[13px] ${
                    active ? "font-semibold text-ink" : done ? "font-medium text-ink" : "text-muted-ink"
                  }`}
                >
                  {step.title}
                </span>
                <span className="sr-only">
                  {`Step ${step.id} of 4`}
                  {active ? " (current)" : done ? " (done)" : ""}
                  {!enabled ? " (needs loan figures first)" : ""}
                </span>
              </span>
              {index < STEPS.length - 1 && (
                <span aria-hidden="true" className="mx-0.5 hidden h-px w-3 self-center bg-border-strong sm:block" />
              )}
            </>
          );

          const cls = `flex min-h-12 flex-1 items-center gap-2 rounded-[12px] border px-2.5 py-1.5 text-left transition-colors sm:px-3 ${
            active
              ? "border-ink bg-surface shadow-[var(--shadow-subtle)]"
              : done
                ? "border-hairline bg-surface hover:bg-sandbox"
                : "border-hairline bg-surface/60 hover:bg-sandbox"
          } ${enabled ? "" : "cursor-not-allowed opacity-55"}`;

          if (href && enabled && !onGoStep) {
            return (
              <li key={step.id} className="min-w-0 flex-1">
                <motion.a
                  href={href}
                  aria-current={active ? "step" : undefined}
                  aria-disabled={!enabled || undefined}
                  {...pressMotion(reduceMotion)}
                  className={cls}
                >
                  {content}
                </motion.a>
              </li>
            );
          }

          return (
            <li key={step.id} className="min-w-0 flex-1">
              <motion.button
                type="button"
                disabled={!enabled}
                aria-current={active ? "step" : undefined}
                onClick={() => enabled && onGoStep?.(step.id)}
                {...pressMotion(reduceMotion)}
                className={cls}
              >
                {content}
              </motion.button>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-[12px] leading-relaxed text-muted-ink">
        {current === 1 && "Start with the cost. You can go back at any time — nothing you typed is lost."}
        {current === 2 && "Warnings first, then affordability. Verification is required before math runs."}
        {current === 3 && "Test a bad month before you commit. This step is optional — you can skip it."}
        {current === 4 && "Only what applies to you is shown. Nothing here decides eligibility."}
      </p>
    </nav>
  );
}
