import { describe, expect, it, beforeEach } from "vitest";
import {
  CHECK_SESSION_VERSION,
  checkBudgetHref,
  checkCostHref,
  checkRisksHref,
  createCheckSession,
  isCheckId,
  loadCheckSession,
  loadCompareDraft,
  loanInputsEqual,
  loanInputsFromAuditFields,
  parseCheckSession,
  parseCompareDraft,
  sanitizeAuditForSession,
  saveCheckSession,
  saveCompareDraft,
  sessionNeedsConfirmation,
  COMPARE_ROUTE,
} from "./check-session";
import fixture from "./__fixtures__/audit-response.json";
import type { AuditResponse } from "./m8-types";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

beforeEach(() => {
  const store = memoryStorage();
  Object.defineProperty(globalThis, "window", {
    value: { sessionStorage: store },
    configurable: true,
    writable: true,
  });
});

describe("check-session ids", () => {
  it("accepts minted ids and rejects reserved words", () => {
    expect(isCheckId("07de4c3c-1c72-4db4-8e81-9816e76b3dc6")).toBe(true);
    expect(isCheckId("latest")).toBe(false);
    expect(isCheckId("current")).toBe(false);
    expect(isCheckId("")).toBe(false);
    expect(isCheckId("../../etc")).toBe(false);
    expect(isCheckId(null)).toBe(false);
  });

  it("route helpers carry only the opaque id", () => {
    const id = "07de4c3c-1c72-4db4-8e81-9816e76b3dc6";
    expect(checkCostHref(id)).toBe(`/check/${id}/cost`);
    expect(checkRisksHref(id)).toBe(`/check/${id}/risks`);
    expect(checkBudgetHref(id)).toBe(`/check/${id}/budget`);
    expect(COMPARE_ROUTE).toBe("/compare");
    for (const href of [checkCostHref(id), checkRisksHref(id), checkBudgetHref(id)]) {
      expect(href).not.toContain("emi=");
      expect(href).not.toContain("100000");
    }
  });
});

describe("check-session round trip", () => {
  it("persists loan, verification, findings, insurance and sample provenance", () => {
    const created = createCheckSession(
      { principal: 100000, emi: 5000, tenure: 24, deductions: 5200 },
      { sampleLoan: true },
    );
    const loaded = loadCheckSession(created.id);
    expect(loaded).not.toBeNull();
    expect(loaded?.loan).toEqual({
      principal: 100000,
      emi: 5000,
      tenure: 24,
      deductions: 5200,
      advertisedRate: null,
    });
    expect(loaded?.sampleLoan).toBe(true);
    expect(loaded?.version).toBe(CHECK_SESSION_VERSION);
  });

  it("preserves updates across navigation and refresh", () => {
    const created = createCheckSession({ principal: 50000, emi: 3000, tenure: 18 });
    const updated = {
      ...created,
      loan: { ...created.loan, principal: 60000 },
      uncertain: [] as never[],
      reviewVersion: 2,
      confirmed: true,
    };
    saveCheckSession(updated);
    expect(loadCheckSession(created.id)?.loan.principal).toBe(60000);
    expect(loadCheckSession(created.id)?.reviewVersion).toBe(2);
  });

  it("returns null for missing or corrupted sessions", () => {
    expect(loadCheckSession("88888888-4444-4444-4444-cccccccccccc")).toBeNull();
    expect(loadCheckSession("not an id!!")).toBeNull();
    expect(parseCheckSession(null)).toBeNull();
    expect(parseCheckSession({ version: 999, id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" })).toBeNull();
    expect(
      parseCheckSession({
        version: 1,
        id: "latest",
        createdAt: 1,
        updatedAt: 2,
      }),
    ).toBeNull();
  });

  it("sanitizes invalid money to null instead of fabricating figures", () => {
    const parsed = parseCheckSession({
      version: 1,
      id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      createdAt: 1,
      updatedAt: 2,
      loan: { principal: -5, emi: Number.NaN, tenure: 0, deductions: -1 },
    });
    expect(parsed?.loan).toEqual({
      principal: null,
      emi: null,
      tenure: null,
      deductions: null,
      advertisedRate: null,
    });
  });

  it("preserves fractional advertised rates without rounding", () => {
    const created = createCheckSession({ advertisedRate: 12.5 });
    expect(created.loan.advertisedRate).toBe(12.5);
    const parsed = parseCheckSession({
      version: 1,
      id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      createdAt: 1,
      updatedAt: 2,
      loan: { advertisedRate: 12.5 },
    });
    expect(parsed?.loan.advertisedRate).toBe(12.5);
    const bad = parseCheckSession({
      version: 1,
      id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      createdAt: 1,
      updatedAt: 2,
      loan: { advertisedRate: 250 },
    });
    expect(bad?.loan.advertisedRate).toBeNull();
  });
});

describe("audit sanitization", () => {
  it("keeps the sanitized surface and drops unknown keys", () => {
    const raw = {
      fields: { principal: { value: 1 } },
      flags: [],
      deterministic_checks: [],
      source_label: "pasted text",
      source_type: "pasted_text",
      ai_status: "semantic_complete",
      notes: ["n"],
      borrowerName: "SHOULD NOT PERSIST",
      rawText: "SHOULD NOT PERSIST",
    };
    const clean = sanitizeAuditForSession(raw);
    expect(clean).not.toBeNull();
    expect(clean).not.toHaveProperty("borrowerName");
    expect(clean).not.toHaveProperty("rawText");
  });

  it("rejects audits without the required sanitized shape", () => {
    expect(sanitizeAuditForSession(null)).toBeNull();
    expect(sanitizeAuditForSession({ flags: [] })).toBeNull();
  });
});

describe("confirmation lifecycle", () => {
  const documentAudit = fixture.document as unknown as AuditResponse;

  it("requires explicit confirmation for a document even when extraction is confident", () => {
    const session = createCheckSession(
      { principal: 100000, emi: 5000, tenure: 24, deductions: 4800 },
      { audit: documentAudit, entryMethod: "upload", uncertain: [] },
    );
    expect(session.confirmed).toBe(false);
    expect(sessionNeedsConfirmation(session)).toBe(true);

    const confirmed = {
      ...session,
      confirmed: true,
      confirmedLoan: { ...session.loan },
      confirmation: { status: "success" as const, message: null, updatedAt: 1 },
    };
    expect(sessionNeedsConfirmation(confirmed)).toBe(false);
  });

  it("re-opens the gate when confirmed figures were edited afterwards", () => {
    const session = createCheckSession(
      { principal: 100000, emi: 5000, tenure: 24 },
      { audit: documentAudit, entryMethod: "upload" },
    );
    const confirmed = {
      ...session,
      confirmed: true,
      confirmedLoan: { ...session.loan },
      confirmation: { status: "success" as const, message: null, updatedAt: 1 },
    };
    expect(sessionNeedsConfirmation(confirmed)).toBe(false);
    expect(
      sessionNeedsConfirmation({
        ...confirmed,
        loan: { ...confirmed.loan, principal: 120000 },
      }),
    ).toBe(true);
  });

  it("does not gate a manual entry that has no audit", () => {
    const session = createCheckSession({ principal: 50000, emi: 3000, tenure: 18 });
    expect(session.entryMethod).toBe("numbers");
    expect(sessionNeedsConfirmation(session)).toBe(false);
  });

  it("treats edited figures as stale instead of reusing the old confirmation", () => {
    const loan = { principal: 100000, emi: 5000, tenure: 24, deductions: 4800, advertisedRate: 14 };
    expect(loanInputsEqual(loan, { ...loan })).toBe(true);
    expect(loanInputsEqual(loan, { ...loan, deductions: 0 })).toBe(false);
    expect(loanInputsEqual(loan, null)).toBe(false);
  });

  it("refuses to trust a legacy document session flagged confirmed without a snapshot", () => {
    const parsed = parseCheckSession({
      version: 1,
      id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      createdAt: 1,
      updatedAt: 2,
      loan: { principal: 100000, emi: 5000, tenure: 24 },
      confirmed: true,
      audit: documentAudit,
    });
    expect(parsed?.confirmed).toBe(false);
    expect(parsed?.entryMethod).toBe("upload");
  });

  it("keeps legacy manual sessions confirmed by snapshotting their figures", () => {
    const parsed = parseCheckSession({
      version: 1,
      id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      createdAt: 1,
      updatedAt: 2,
      loan: { principal: 100000, emi: 5000, tenure: 24 },
      confirmed: true,
    });
    expect(parsed?.confirmed).toBe(true);
    expect(parsed?.confirmedLoan?.principal).toBe(100000);
    expect(parsed?.entryMethod).toBe("numbers");
  });

  it("projects extracted fields into loan inputs without inventing values", () => {
    const loan = loanInputsFromAuditFields(documentAudit.fields);
    expect(loan.principal).toBe(100000);
    expect(loan.emi).toBe(5000);
    expect(loan.tenure).toBe(24);
    expect(loan.deductions).toBe(4800);
    expect(loan.advertisedRate).toBe(14);
  });

  it("drops a stale submitting status on reload", () => {
    const parsed = parseCheckSession({
      version: 1,
      id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      createdAt: 1,
      updatedAt: 2,
      loan: { principal: 1, emi: 1, tenure: 1 },
      confirmation: { status: "submitting", message: null, updatedAt: 1 },
    });
    expect(parsed?.confirmation.status).toBe("editing");
  });
});

describe("compare drafts", () => {
  it("persists A/B drafts with edited provenance", () => {
    saveCompareDraft({
      version: 1,
      left: { principal: 100000, emi: 5000, tenure: 24, deductions: 5200, foreclosurePenalty: 0 },
      right: { principal: 120000, emi: 4900, tenure: 24, deductions: 1000, foreclosurePenalty: null },
      editedLeft: true,
      editedRight: false,
      updatedAt: 1,
    });
    const draft = loadCompareDraft();
    expect(draft?.editedLeft).toBe(true);
    expect(draft?.editedRight).toBe(false);
    expect(draft?.right.foreclosurePenalty).toBeNull();
  });

  it("rejects corrupt drafts instead of rendering them", () => {
    expect(parseCompareDraft(null)).toBeNull();
    expect(parseCompareDraft({ version: 1, left: null, right: null, updatedAt: 1 })).toBeNull();
  });
});
