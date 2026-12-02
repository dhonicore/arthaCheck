"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useReducedMotionSafe } from "@/lib/motion-presets";
import { checkBudgetHref, checkCostHref, checkRisksHref } from "@/lib/check-session";
import { cn } from "@/lib/utils";

export type CheckStep = "cost" | "risks" | "budget";

const STEPS: { id: CheckStep; label: string }[] = [
  { id: "cost", label: "1 Cost" },
  { id: "risks", label: "2 Risks" },
  { id: "budget", label: "3 Affordability" },
];

/**
 * Step navigation across the check destinations. Every step is a real link —
 * Cost, Risks and Affordability are destinations, never a forced wizard.
 * Completed steps render a check prefix; the active step is ink-filled.
 */
export function CheckSteps({
  id,
  active,
  done,
}: {
  id: string;
  active: CheckStep;
  done?: Partial<Record<CheckStep, boolean>>;
}) {
  const reduceMotion = useReducedMotionSafe();
  const hrefs: Record<CheckStep, string> = {
    cost: checkCostHref(id),
    risks: checkRisksHref(id),
    budget: checkBudgetHref(id),
  };
  return (
    <nav aria-label="Check progress" className="flex flex-wrap items-center gap-2">
      {STEPS.map((step, index) => {
        const isActive = step.id === active;
        const isDone = done?.[step.id] === true && !isActive;
        return (
          <span key={step.id} className="flex items-center gap-2">
            {index > 0 && (
              <span aria-hidden="true" className="h-px w-6 bg-hairline" />
            )}
            <Link
              href={hrefs[step.id]}
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "relative inline-flex min-h-11 items-center rounded-full border px-4 text-[13px] font-medium transition-colors focus-visible:outline-none",
                isActive
                  ? "border-ink text-on-ink"
                  : isDone
                    ? "border-mint-border bg-mint-tint text-mint-ink"
                    : "border-hairline bg-surface text-ink hover:bg-sandbox",
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="check-step-active"
                  aria-hidden="true"
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 550, damping: 38, mass: 0.85 }
                  }
                  className="absolute inset-0 rounded-full bg-ink"
                />
              )}
              <span className="relative z-10">{isDone ? `✓ ${step.label}` : step.label}</span>
            </Link>
          </span>
        );
      })}
    </nav>
  );
}

/** Mobile progress: three segments with the active one ink-filled. */
export function CheckProgress({ active }: { active: CheckStep }) {
  const order: CheckStep[] = ["cost", "risks", "budget"];
  const activeIndex = order.indexOf(active);
  const labels: Record<CheckStep, string> = {
    cost: "Cost",
    risks: "Risks",
    budget: "Affordability",
  };
  return (
    <div className="sm:hidden">
      <div className="flex gap-1.5" aria-hidden="true">
        {order.map((step, index) => (
          <span
            key={step}
            className={cn(
              "h-1 flex-1 rounded-full",
              index <= activeIndex ? "bg-ink" : "bg-hairline",
            )}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[12px] text-muted-ink">
        Step {activeIndex + 1} of 3 · {labels[active]}
      </p>
    </div>
  );
}
