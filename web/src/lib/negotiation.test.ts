import { describe, expect, it } from "vitest";
import {
  buildNegotiationMessage,
  detectNegotiationTriggers,
  whatsappHref,
  type NegotiationInput,
} from "./negotiation";

const base: NegotiationInput = {
  findings: [],
  principal: 100_000,
  emi: 5_000,
  tenure: 24,
  deductions: null,
  insurancePremium: null,
};

describe("M6 WhatsApp negotiation (AC-M6.1)", () => {
  it("stays hidden when no fee, insurance or cooling-off finding exists", () => {
    expect(buildNegotiationMessage(base)).toBeNull();
    expect(
      detectNegotiationTriggers({
        ...base,
        findings: [{ family: "penal_charges", status: "confirmed" }],
      }).hasFees,
    ).toBe(false);
  });

  it("appears with negotiable fees and uses the exact rupee figures", () => {
    const message = buildNegotiationMessage({ ...base, deductions: 5_200 });
    expect(message).toContain("₹1,00,000");
    expect(message).toContain("₹5,000");
    expect(message).toContain("₹5,200");
    expect(detectNegotiationTriggers({ ...base, deductions: 5_200 }).hasFees).toBe(true);
  });

  it("uses the audited insurance premium and distinguishes confirmed cooling-off blocks", () => {
    const message = buildNegotiationMessage({
      ...base,
      findings: [
        { family: "bundled_insurance", status: "potential" },
        { family: "cooling_off", status: "confirmed" },
      ],
      insurancePremium: 1_800,
    });
    expect(message).toContain("₹1,800");
    expect(message).toContain("appears to block a cooling-off exit");
    expect(buildNegotiationMessage({ ...base, findings: [{ family: "cooling_off", status: "potential" }] })).toContain(
      "Please confirm the cooling-off exit window",
    );
  });

  it("produces an encoded WhatsApp deep link", () => {
    const link = whatsappHref("Hello ₹5,000");
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(link)).toContain("₹5,000");
  });
});
