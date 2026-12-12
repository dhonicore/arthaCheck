import { afterEach, describe, expect, it, vi } from "vitest";
import { auditDocumentApi } from "./api-client";
import { prepareAuditText } from "./audit-handoff";

const RAW_PITCH = [
  "Name: Aarav Sharma",
  "PAN: ABCDE1234F",
  "Mobile: +91 98765 43210",
  "Email: aarav.sharma@example.com",
  "Loan amount ₹1,00,000, EMI ₹5,000 for 24 months, processing fee ₹5,200.",
].join("\n");

function fetchMock() {
  return vi.fn<typeof fetch>(async () =>
    new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("audit request-body privacy", () => {
  it("sends only sanitized text when the local scrub is safe", async () => {
    const decision = prepareAuditText(RAW_PITCH);
    expect(decision.safe).toBe(true);
    if (!decision.safe) return;

    const mock = fetchMock();
    vi.stubGlobal("fetch", mock);
    await auditDocumentApi({
      source_label: "Pasted offer",
      source_type: "pasted_text",
      text: decision.text,
    });

    expect(mock).toHaveBeenCalledTimes(1);
    const init = mock.mock.calls[0]?.[1];
    expect(init).toBeDefined();
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    const serialized = JSON.stringify(body);

    for (const raw of [
      "Aarav Sharma",
      "ABCDE1234F",
      "98765 43210",
      "aarav.sharma@example.com",
    ]) {
      expect(serialized).not.toContain(raw);
    }
    expect(serialized).toContain("₹1,00,000");
    expect(serialized).toContain("₹5,000");
    expect(serialized).toContain("₹5,200");
  });

  it("never calls the API when residual PII blocks transmission", async () => {
    const mock = fetchMock();
    vi.stubGlobal("fetch", mock);

    const decision = prepareAuditText("Reference 1234567890123456789");
    expect(decision.safe).toBe(false);
    if (decision.safe) {
      await auditDocumentApi({
        source_label: "Pasted offer",
        source_type: "pasted_text",
        text: decision.text,
      });
    }

    expect(mock).not.toHaveBeenCalled();
  });

  it("rejects empty text without a network call", () => {
    const decision = prepareAuditText("   ");
    expect(decision).toEqual({ safe: false, reason: "empty" });
  });
});
