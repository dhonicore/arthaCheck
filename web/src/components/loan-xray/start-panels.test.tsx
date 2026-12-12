/** Server-rendered regression coverage for the Start input panels.
 * Uses deterministic initial props only — no network, no timers.
 */
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { auditStatusText, PastePanel, UploadPanel } from "./start-panels";

function renderUpload(busy: boolean): string {
  return renderToString(
    React.createElement(UploadPanel, {
      busy,
      onAudit: () => undefined,
    }),
  );
}

function renderPaste(busy: boolean): string {
  return renderToString(
    React.createElement(PastePanel, {
      busy,
      onAudit: () => undefined,
    }),
  );
}

describe("start upload panel", () => {
  it("idle shows the dropzone with no processing card", () => {
    const html = renderUpload(false);
    expect(html).toContain("KFS PDF, screenshot or photo");
    expect(html).toContain("Choose document");
    expect(html).not.toContain("scan-processing-status");
    expect(html).not.toContain("Analyzing…");
  });

  it("auditing state labels actions and shows real processing stages", () => {
    const html = renderUpload(true);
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

describe("audit status copy", () => {
  it("is honest about a slow cold start and never fakes completion", () => {
    expect(auditStatusText("auditing", false, true)).toBe("Checking the sanitized terms…");
    expect(auditStatusText("auditing", true, true)).toContain("cold start");
    expect(auditStatusText("extracting", true, false)).toContain("on this device");
    expect(auditStatusText("idle", false, true)).toContain("only sanitized text was sent");
    expect(auditStatusText("idle", false, false)).toBeNull();
  });
});

describe("start paste panel", () => {
  it("idle shows the analyze action with no processing card", () => {
    const html = renderPaste(false);
    expect(html).toContain("Analyze offer");
    expect(html).toContain("Paste the loan SMS or agent message");
    expect(html).not.toContain("scan-processing-status");
  });

  it("auditing state shows the genuine audit phase", () => {
    const html = renderPaste(true);
    expect(html).toContain("Analyzing…");
  });
});
