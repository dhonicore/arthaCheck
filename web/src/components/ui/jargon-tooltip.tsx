"use client";

import * as React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Dotted-underline jargon help. The explanation is supplied by the caller and
 * must use the borrower's own figures; no generic definition is invented here.
 */
export function JargonTooltip({
  term,
  explanation,
  className = "",
  bare = false,
}: {
  term: string;
  explanation: string;
  className?: string;
  /** Compact inline trigger (no 44px box); for use inside labels and legends
   *  where the surrounding row already meets touch targets. */
  bare?: boolean;
}) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          {bare ? (
            <button
              type="button"
              aria-label={`What ${term} means for your figures`}
              className={`inline rounded-sm underline decoration-dotted decoration-current underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-current/40 ${className}`}
            >
              {term}
            </button>
          ) : (
            <button
              type="button"
              aria-label={`What ${term} means for your figures`}
              className={`-mx-1 -my-3 inline-flex min-h-12 min-w-12 items-center px-1 align-baseline text-[inherit] font-[inherit] underline decoration-dotted decoration-current underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-current/40 ${className}`}
            >
              {term}
            </button>
          )}
        </TooltipTrigger>
        <TooltipContent
          side="top"
          className="max-w-[280px] rounded-[12px] border border-hairline bg-surface px-3 py-2 text-[12px] leading-relaxed text-label shadow-card"
        >
          <span>{explanation}</span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
