"use client";

import * as React from "react";

/**
 * Trailing arrow for primary CTAs. The nudge itself lives in `.cta-arrow`
 * (globals.css) so the whole control — hover, keyboard focus, or touch —
 * triggers it via the parent's `group` class with transform only.
 */
export function CtaArrow({ children = "→" }: { children?: React.ReactNode }) {
  return (
    <span aria-hidden="true" className="cta-arrow">
      {children}
    </span>
  );
}
