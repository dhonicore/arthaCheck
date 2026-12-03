import { describe, expect, it } from "vitest";
import fixture from "./__fixtures__/audit-response.json";
import type { AuditResponse } from "./m8-types";
import { summarizeLoanConditions } from "./loan-conditions";

function auditWith(overrides: Partial<AuditResponse>): AuditResponse {
  return {
    ...(fixture.document as unknown as AuditResponse),
    ...overrides,
  };
}

describe("loan-condition summary", () => {
  it("counts real flags and says when clause reading completed", () => {
    const summary = summarizeLoanConditions(
      auditWith({ ai_status: "semantic_complete", flags: fixture.document.flags as never }),
    );
    expect(summary.state).toBe("checked");
    expect(summary.tone).toBe("caution");
    expect(summary.count).toBe(4);
    expect(summary.label).toBe("Review loan conditions");
    expect(summary.statusLabel).toBe("4 findings to review");
    expect(summary.detail).toContain("quotes the clause");
    expect(summary.risksHeading).toBe("4 clauses to question before you sign.");
  });

  it("labels deterministic findings honestly when clause reading failed", () => {
    const summary = summarizeLoanConditions(
      auditWith({ ai_status: "semantic_unavailable", flags: fixture.document.flags as never }),
    );
    expect(summary.state).toBe("partial");
    expect(summary.tone).toBe("caution");
    expect(summary.count).toBe(4);
    expect(summary.statusLabel).toBe("4 rule-based findings");
    expect(summary.detail).toContain("not a full clause review");
    expect(summary.risksHeading).toBe("4 rule-based findings to check before you sign.");
  });

  it("never turns a clean scan into a clearance", () => {
    const summary = summarizeLoanConditions(
      auditWith({ ai_status: "semantic_complete", flags: [] }),
    );
    expect(summary.state).toBe("checked");
    expect(summary.tone).toBe("safe");
    expect(summary.count).toBe(0);
    expect(summary.statusLabel).toBe("No red-flag wording found");
    expect(summary.detail).toContain("not a clearance");
    expect(summary.risksDetail).toContain("not a clearance");
  });

  it("does not call a clean rule-based scan a clause review", () => {
    const summary = summarizeLoanConditions(
      auditWith({ ai_status: "semantic_failed", flags: [] }),
    );
    expect(summary.state).toBe("partial");
    expect(summary.tone).toBe("caution");
    expect(summary.statusLabel).toBe("Rule-based checks only");
    expect(summary.risksHeading).toBe("Rule-based checks found nothing to flag.");
    expect(summary.risksDetail).toContain("neither a full clause review nor a clearance");
  });

  it("states that a manual check has no document evidence", () => {
    const summary = summarizeLoanConditions(null);
    expect(summary.state).toBe("unavailable");
    expect(summary.tone).toBe("neutral");
    expect(summary.count).toBeNull();
    expect(summary.statusLabel).toBe("No document checked");
    expect(summary.detail).toContain("Nothing here is a clearance");
  });

  it("uses singular counts without changing the meaning", () => {
    const summary = summarizeLoanConditions(
      auditWith({
        ai_status: "semantic_complete",
        flags: [fixture.document.flags[0]] as never,
      }),
    );
    expect(summary.statusLabel).toBe("1 finding to review");
    expect(summary.risksHeading).toBe("1 clause to question before you sign.");
  });
});
