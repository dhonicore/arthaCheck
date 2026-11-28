/** Server-rendered regression coverage for scan-flow processing feedback.
 * Uses deterministic initial props only — no network, no timers.
 */
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { ScanOfferTab } from "./scan-offer-tab";

function render(busy: boolean): string {
  return renderToString(
    React.createElement(ScanOfferTab, {
      busy,
      onOpenDiff: () => undefined,
      onTrySample: () => undefined,
      onAudit: () => undefined,
    }),
  );
}

describe("scan offer processing feedback", () => {
  it("idle shows the analyze action with no processing card", () => {
    const html = render(false);
    expect(html).toContain("Analyze offer");
    expect(html).toContain("Drop KFS PDF, WhatsApp screenshot, or paste loan SMS.");
    expect(html).not.toContain("scan-processing-status");
    expect(html).not.toContain("Analyzing…");
  });

  it("auditing state labels actions and shows real processing stages", () => {
    const html = render(true);
    expect(html).toContain("Analyzing…");
    expect(html).toContain("scan-processing-status");
    expect(html).toContain("Document received");
    expect(html).toContain("Extracting text");
    expect(html).toContain("Checking loan terms");
    expect(html).toContain("Reviewing clauses");
    // Honest states only: extraction done, terms active, clauses pending.
    expect(html).toContain('data-testid="scan-stage-0" data-state="done"');
    expect(html).toContain('data-testid="scan-stage-2" data-state="active"');
    expect(html).toContain('data-testid="scan-stage-3" data-state="pending"');
    // Duplicate submission stays disabled while processing.
    expect(html).toContain("disabled");
  });
});
