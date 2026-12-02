"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { formatINR } from "@/lib/math";
import { budgetRouteHref } from "@/lib/routes";
import { pressMotion } from "@/lib/motion-presets";

interface BudgetNextStepProps {
  emi: number | null;
  principal?: number | null;
  tenure?: number | null;
  deductions?: number | null;
  apr?: number | null;
  /** Phase 2: opaque destination href (no figures in URL). Falls back to legacy. */
  href?: string;
}

export function BudgetNextStep({
  emi,
  principal,
  tenure,
  deductions,
  apr,
  href: hrefOverride,
}: BudgetNextStepProps) {
  const reduceMotion = useReducedMotion();
  const legacyHref =
    emi !== null
      ? budgetRouteHref(emi, {
          principal,
          tenure,
          deductions,
          apr,
        })
      : null;
  const href = hrefOverride ?? legacyHref;
  const label =
    emi !== null
      ? `Check if my monthly budget can handle ${formatINR(emi)}/mo`
      : "Check if my monthly budget can handle this EMI";

  if (href) {
    return (
      <motion.a
        href={href}
        {...pressMotion(reduceMotion)}
        className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[14px] bg-ink px-5 py-3 text-[15px] font-medium text-on-ink transition-colors hover:bg-ink-hover focus-visible:outline-none"
      >
        <span>{label}</span>
        <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
      </motion.a>
    );
  }

  return (
    <div
      aria-disabled="true"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-hairline pt-4"
    >
      <p className="text-[13px] font-medium leading-snug text-ink">{label}</p>
      <span className="shrink-0 rounded-pill border border-hairline bg-surface px-2.5 py-1 text-[11px] font-medium text-muted-ink">
        Enter loan figures first
      </span>
    </div>
  );
}
