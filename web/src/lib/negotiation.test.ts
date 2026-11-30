import { describe, expect, it } from "vitest";
import {
  buildLenderQuestions,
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

describe("lender questions for every finding family (Step 4)", () => {
  it("asks penal-charge questions with confirmed vs potential wording and figures", () => {
    const confirmed = buildLenderQuestions({
      ...base,
      findings: [{ family: "penal_charges", status: "confirmed", rupeeImpact: 410 }],
    });
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0].family).toBe("penal_charges");
    expect(confirmed[0].status).toBe("confirmed");
    expect(confirmed[0].question).toContain("states penal interest");
    expect(confirmed[0].question).toContain("₹410");
    expect(confirmed[0].question).toContain("penal charges, not extra interest");

    const potential = buildLenderQuestions({
      ...base,
      findings: [{ family: "penal_charges", status: "potential" }],
    });
    expect(potential).toHaveLength(1);
    expect(potential[0].status).toBe("potential");
    expect(potential[0].question).toContain("appears to mention penal interest");
    expect(potential[0].question).not.toContain("₹");
  });

  it("asks foreclosure questions without inventing a lock-in or a charge", () => {
    const confirmed = buildLenderQuestions({
      ...base,
      findings: [{ family: "foreclosure_lockin", status: "confirmed", rupeeImpact: 4000 }],
    });
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0].question).toContain("foreclosure or lock-in clause");
    expect(confirmed[0].question).toContain("₹4,000");
    expect(confirmed[0].question).toContain("in writing");

    const potential = buildLenderQuestions({
      ...base,
      findings: [{ family: "foreclosure_lockin", status: "potential" }],
    });
    expect(potential[0].question).toContain("appears to include");
    expect(potential[0].question).not.toContain("RBI bars");
  });

  it("covers all families in severity order with no duplicates", () => {
    const questions = buildLenderQuestions({
      ...base,
      deductions: 5_200,
      insurancePremium: 1_800,
      findings: [
        { family: "bundled_insurance", status: "potential" },
        { family: "bundled_insurance", status: "potential" },
        { family: "penal_charges", status: "confirmed", rupeeImpact: 410 },
        { family: "foreclosure_lockin", status: "potential" },
        { family: "cooling_off", status: "confirmed" },
      ],
    });
    expect(questions.map((q) => q.family)).toEqual([
      "upfront_fees",
      "bundled_insurance",
      "penal_charges",
      "foreclosure_lockin",
      "cooling_off",
    ]);
    const message = buildNegotiationMessage({
      ...base,
      deductions: 5_200,
      insurancePremium: 1_800,
      findings: [
        { family: "penal_charges", status: "confirmed", rupeeImpact: 410 },
        { family: "foreclosure_lockin", status: "potential" },
      ],
    });
    expect(message).toContain("penal interest");
    expect(message).toContain("foreclosure or lock-in");
  });

  it("detects penal and foreclosure triggers with figures", () => {
    const triggers = detectNegotiationTriggers({
      ...base,
      findings: [
        { family: "penal_charges", status: "confirmed", rupeeImpact: 410 },
        { family: "foreclosure_lockin", status: "potential" },
      ],
    });
    expect(triggers.hasPenalCharges).toBe(true);
    expect(triggers.penalChargesConfirmed).toBe(true);
    expect(triggers.penalFigure).toBe(410);
    expect(triggers.hasForeclosureLockin).toBe(true);
    expect(triggers.foreclosureLockinConfirmed).toBe(false);
    expect(triggers.foreclosureFigure).toBeNull();
  });
});
