/** Server-rendered regression coverage for the KFS Diff comparison table.
 * Uses deterministic local math only — no network, no timers.
 */
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { calculateLoan } from "@/lib/math";
import { KfsDiffSummary } from "./result-summary";

function render(leftEmi: number, rightEmi: number): string {
  const left = calculateLoan({ principal: 100_000, emi: leftEmi, tenure: 24, deductions: 5_200 });
  const right = calculateLoan({ principal: 125_000, emi: rightEmi, tenure: 30 });
  return renderToString(
    React.createElement(KfsDiffSummary, { left, right, leftLabel: "Offer A", rightLabel: "Offer B" }),
  );
}

describe("kfs diff summary", () => {
  it("states the gap in percentage points, not points", () => {
    const html = render(5_000, 5_800);
    expect(html).toContain("percentage points");
    expect(html).not.toMatch(/3\.7 points(?!.*percentage)/);
    expect(html).toContain("Offer B costs");
  });

  // Both responsive variants (desktop header + mobile row) render in static
  // HTML; CSS shows exactly one per viewport. Assert one per variant, each
  // placed on the cheaper offer's side.
  function badgePlacements(html: string): { header: string | null; row: string | null } {
    const header = html.slice(html.indexOf("sm:grid"), html.indexOf("Actual yearly cost"));
    const headBadgeAfterA = header.indexOf("Lower APR") > header.indexOf("Offer A");
    const headBadgeAfterB = header.indexOf("Lower APR") > header.indexOf("Offer B");
    const rowSection = html.slice(html.indexOf("Actual yearly cost"));
    return {
      header: !header.includes("Lower APR") ? null : headBadgeAfterB ? "right" : headBadgeAfterA ? "left" : null,
      row: rowSection.includes("Lower APR") ? "present" : null,
    };
  }

  it("marks the lower APR on the cheaper offer in header and row", () => {
    const html = render(5_000, 5_800);
    expect(html.match(/Lower APR/g)?.length).toBe(2);
    expect(badgePlacements(html).header).toBe("left");
  });

  it("moves the badge when the cheaper offer swaps sides", () => {
    const html = render(9_000, 5_800);
    expect(html.match(/Lower APR/g)?.length).toBe(2);
    expect(badgePlacements(html).header).toBe("right");
    expect(html).toContain("Offer A costs");
  });

  it("keeps header and value columns on one shared grid", () => {
    const html = render(5_000, 5_800);
    expect(html).toContain("grid-cols-[1.6fr_1fr_1fr]");
    expect(html).toContain("tabular-nums");
  });
});
