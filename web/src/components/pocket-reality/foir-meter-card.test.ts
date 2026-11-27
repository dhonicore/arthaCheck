import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import React from "react";
import { FoirMeterCard } from "./foir-meter-card";
import { calculateSurvival } from "@/lib/survival";

function render(foir: number): string {
  const result = calculateSurvival({
    salary: 40_000,
    expenses: 24_000,
    existingEmis: 3_000,
    newEmi: 5_000,
  });
  return renderToString(
    React.createElement(FoirMeterCard, {
      result: { ...result, foir },
    }),
  );
}

describe("FOIR meter labels", () => {
  it("labels the bands with the same thresholds used by classifyFoirZone", () => {
    const html = render(20);
    expect(html).toContain("Safe under 40%");
    expect(html).toContain("Tight 40–50%");
    expect(html).toContain("Danger over 50%");
    expect(html).not.toContain("20% Safe");
    expect(html).not.toContain("40% Tight");
    expect(html).not.toContain("50%+ Danger");
  });
});
