import { describe, expect, it } from "vitest";
import {
  buildShareData,
  monthsToSave,
  sharePlainText,
  shouldShowSaveInstead,
} from "./actions";
import { buildExplainer, VERNACULAR_OPTIONS } from "./vernacular";

describe("M6 save-instead and privacy-safe share (AC-M6.2 / AC-M6.6)", () => {
  it("counts months of saving toward an explicit sub-₹1L target", () => {
    expect(shouldShowSaveInstead(99_999)).toBe(true);
    expect(shouldShowSaveInstead(100_000)).toBe(false);
    expect(shouldShowSaveInstead(null)).toBe(false);
    expect(monthsToSave(94_800, 5_000)).toBe(19);
    expect(monthsToSave(80_000, 5_000)).toBe(16);
    expect(monthsToSave(5_000, 5_000)).toBe(1);
    expect(monthsToSave(5_000, 0)).toBeNull();
    expect(monthsToSave(null, 5_000)).toBeNull();
  });

  it("never carries salary into share data or WhatsApp text", () => {
    const data = buildShareData({
      netCash: 94_800,
      totalInterestAndFees: 25_200,
      foirZone: "caution",
      shockBounceRisk: true,
    });
    expect(data).toEqual({
      cashInHand: "₹94,800",
      totalInterest: "₹25,200",
      safetyRating: "Tight FOIR buffer · shock shortfall",
    });
    expect(JSON.stringify(data)).not.toMatch(/salary/i);
    const text = sharePlainText(data);
    expect(text).toContain("Cash in Hand");
    expect(text).toContain("Total Interest");
    expect(text).toContain("Safety Rating");
    expect(text).not.toMatch(/salary/i);
  });

  it("renders unknown figures as a neutral dash", () => {
    const data = buildShareData({
      netCash: null,
      totalInterestAndFees: null,
      foirZone: "safe",
      shockBounceRisk: false,
    });
    expect(data.cashInHand).toBe("—");
    expect(data.totalInterest).toBe("—");
  });

  it("offers Hindi, Kannada and Tamil explainers without approval claims", () => {
    expect(VERNACULAR_OPTIONS.map((option) => option.id)).toEqual(["hi", "kn", "ta"]);
    const data = buildShareData({
      netCash: 94_800,
      totalInterestAndFees: 25_200,
      foirZone: "safe",
      shockBounceRisk: false,
    });
    for (const option of VERNACULAR_OPTIONS) {
      const script = buildExplainer(option.id, data);
      expect(script).toContain(data.cashInHand);
      expect(script).toContain(data.totalInterest);
      expect(script).not.toMatch(/salary|आय|ಆದಾಯ|வருமான/i);
    }
    expect(buildExplainer("hi", data)).toContain("ऋण स्वीकृति नहीं");
  });
});
