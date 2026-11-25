"use client";

import { formatINR } from "@/lib/math";
import { monthsToSaveForPurchase, shouldShowSaveInstead } from "@/lib/actions";

interface SaveInsteadCardProps {
  principal: number | null;
  emi: number;
}

export function SaveInsteadCard({ principal, emi }: SaveInsteadCardProps) {
  if (principal === null || !shouldShowSaveInstead(principal)) return null;
  const months = monthsToSaveForPurchase(principal, emi);
  if (months === null) return null;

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
          {months === 1 ? "month" : "months"} of setting aside {formatINR(emi)} buys this {formatINR(principal)} purchase outright.
        </h2>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted-ink">
        Saving the same amount instead of borrowing means no interest and no EMI after the{" "}
        {months === 1 ? "month" : "months"} — assuming you can genuinely pause the purchase for that long.
      </p>
    </section>
  );
}
