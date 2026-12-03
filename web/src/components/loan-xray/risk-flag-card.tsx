"use client";

import { whatsappHref } from "@/lib/negotiation";

/**
 * Reference-styled risk card (boards 5/8): severity pill, title, mono rupee
 * impact right-aligned, one-line explainer, source + lender actions.
 * On mobile the header opens the source sheet; on desktop the links sit
 * inline below the explainer.
 */
export function RiskFlagCard({
  severity,
  title,
  impactLabel,
  explainer,
  onViewSource,
  askHref,
  askLabel = "Ask your lender",
}: {
  severity: "high" | "medium" | "ask";
  title: string;
  impactLabel: string;
  explainer: string;
  onViewSource: (() => void) | null;
  askHref: string | null;
  askLabel?: string;
}) {
  const pill =
    severity === "high" ? (
      <span className="shrink-0 rounded-full bg-shock-tint px-2.5 py-1 text-[11px] font-semibold text-danger-bright sm:px-3 sm:py-1 sm:text-[12px]">
        High
      </span>
    ) : severity === "medium" ? (
      <span className="shrink-0 rounded-full bg-amber-tint px-2.5 py-1 text-[11px] font-semibold text-amber-ink sm:px-3 sm:py-1 sm:text-[12px]">
        Medium
      </span>
    ) : (
      <span className="shrink-0 rounded-full bg-sandbox px-2.5 py-1 text-[11px] font-semibold text-label sm:px-3 sm:py-1 sm:text-[12px]">
        Ask
      </span>
    );
  // The rupee impact is a full sentence, not a short figure: giving it its own
  // row keeps the title readable and prevents it from overflowing narrow cards.
  const header = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        {pill}
        <span className="min-w-0 flex-1 text-[14px] font-bold leading-snug text-ink sm:text-[16px]">
          {title}
        </span>
      </span>
      {impactLabel ? (
        <span className="tabular-figures block font-mono text-[12px] leading-snug text-ink sm:self-end sm:text-[13px]">
          {impactLabel}
        </span>
      ) : null}
    </>
  );
  return (
    <article className="rounded-[14px] bg-surface p-4 shadow-card sm:rounded-[16px] sm:px-5 sm:py-[18px]">
      {onViewSource ? (
        <button
          type="button"
          onClick={onViewSource}
          aria-label={`View source clause for ${title}`}
          className="flex w-full flex-col gap-1 text-left focus-visible:outline-none sm:hidden"
        >
          {header}
        </button>
      ) : null}
      <div
        className={`w-full flex-col gap-1 ${onViewSource ? "hidden sm:flex" : "flex"}`}
      >
        {header}
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted-ink sm:mt-2 sm:text-[14px]">
        {explainer}
      </p>
      <div className="mt-2.5 hidden gap-4 sm:flex">
        {onViewSource && (
          <button
            type="button"
            onClick={onViewSource}
            className="inline-flex min-h-11 items-center text-[13px] font-medium text-ink underline decoration-hairline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
          >
            View source clause
          </button>
        )}
        {askHref && (
          <a
            href={askHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-[13px] font-medium text-ink underline decoration-hairline underline-offset-4 hover:decoration-ink focus-visible:outline-none"
          >
            {askLabel}
          </a>
        )}
      </div>
    </article>
  );
}

export function askLenderHref(question: string): string {
  return whatsappHref(question);
}
