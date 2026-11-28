/** Server-rendered regression coverage for the review workspace.
 * Uses deterministic fixtures only — no live Gemini call and no network.
 */
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { FieldReviewWorkspace } from "./verification-card";
import { FIELD_LABELS, REVIEW_FIELD_NAMES } from "@/lib/review-fields";
import type { AuditResponse } from "@/lib/m8-types";
import fixture from "@/lib/__fixtures__/audit-response.json";

function render(variant: "pasted" | "document"): string {
  const audit = fixture[variant] as unknown as AuditResponse;
  return renderToString(
    React.createElement(FieldReviewWorkspace, {
      audit,
      sourceType: audit.source_type,
      onConfirmed: () => undefined,
      onOpenCitation: () => undefined,
    }),
  );
}

describe("field review workspace", () => {
  it("shows all nine extracted fields in one reviewable workspace", () => {
    const html = render("pasted");
    for (const name of REVIEW_FIELD_NAMES) {
      expect(html).toContain(`id="review-${name}"`);
      expect(html).toContain(FIELD_LABELS[name]);
      expect(html).toContain(`data-testid="field-source-${name}"`);
    }
    expect(html).toContain('id="review-heading"');
    expect(html).toContain("Confirm figures &amp; calculate");
  });

  it("distinguishes missing and verify values with their quotes", () => {
    const html = render("pasted");
    expect(html).toContain('data-testid="field-state-processing_fee"');
    expect(html).toContain("Missing");
    expect(html).toContain('data-testid="field-state-principal"');
    expect(html).toContain("Verify");
    expect(html).toContain("Sanctioned amount: Rs.1,00,000");
    expect(html).toContain("No quote captured");
    expect(html).toContain("No page was captured");
    expect(html).not.toContain('data-testid="field-edited-principal"');
  });

  it("shows pages and a desktop evidence panel when the document is attached", () => {
    const html = render("document");
    expect(html).toContain("Page 1");
    expect(html).toContain("Source evidence");
    expect(html).toContain("Highlight in document");
    expect(html).toContain("Confident");
  });

  it("never turns a missing value into a zero", () => {
    const html = render("pasted");
    expect(html).toContain("Extracted:");
    expect(html).toContain("—");
    expect(html).not.toContain('value="0"');
  });
});
