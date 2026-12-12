"use client";

import { formatINR } from "@/lib/math";
import { monthsToSave, shouldShowSaveInstead } from "@/lib/actions";

interface SaveInsteadCardProps {
  principal: number | null;
  deductions: number | null;
  emi: number;
}

export function SaveInsteadCard({ principal, deductions, emi }: SaveInsteadCardProps) {
  const target =
    principal === null ? null : Math.max(0, principal - Math.max(0, deductions ?? 0));
  if (target === null || !shouldShowSaveInstead(target)) return null;
  const months = monthsToSave(target, emi);
  if (months === null) return null;
  const upfront = Math.max(0, deductions ?? 0);

  return (
    <section
      aria-labelledby="save-instead-heading"
      data-testid="save-instead-card"
      className="rounded-card border border-hairline bg-sandbox p-5 sm:p-7"
    >
      <p className="eyebrow">Save-instead counterfactual</p>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-serif text-[44px] leading-none tracking-[-0.03em] text-ink sm:text-[52px]">
          {months}
        </span>
        <h2 id="save-instead-heading" className="text-[15px] font-medium text-label">
          {months === 1 ? "month" : "months"} of setting aside {formatINR(emi)} reaches this{" "}
          {formatINR(target)} target.
        </h2>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted-ink">
        The target is net disbursal — the {formatINR(principal ?? 0)} sanctioned amount minus{" "}
        {formatINR(upfront)} upfront deductions. It is a proxy for the cash you would set aside, not
        cash already in hand. Saving it means no interest and no EMI after the{" "}
        {months === 1 ? "month" : "months"} — assuming you can genuinely pause the purchase for that
        long.
      </p>
    </section>
  );
}
