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
      altOpen: null,
      onAltOpenChange: () => undefined,
      manualForm: React.createElement("div", null, "Manual form"),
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
    expect(html).toContain("Upload your loan offer");
    expect(html).toContain("Choose document");
    expect(html).toContain("Compare two loans");
    expect(html).not.toContain("scan-processing-status");
    expect(html).not.toContain("Analyzing…");
  });

  it("auditing state labels actions and shows real processing stages", () => {
    const html = render(true);
    expect(html).toContain("Analyzing…");
    expect(html).toContain("scan-processing-status");
    expect(html).toContain("Extract text locally");
    expect(html).toContain("Redact detected PII locally");
    expect(html).toContain("Audit sanitized terms");
    // Honest states only: extraction + redaction done, audit active.
    expect(html).toContain('data-testid="scan-stage-0" data-state="done"');
    expect(html).toContain('data-testid="scan-stage-1" data-state="done"');
    expect(html).toContain('data-testid="scan-stage-2" data-state="active"');
    // Duplicate submission stays disabled while processing.
    expect(html).toContain("disabled");
  });
});
