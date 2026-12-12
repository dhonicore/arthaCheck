import { describe, expect, it } from "vitest";
import { LANGUAGES, translate } from "./i18n";

const CORE_KEYS = [
  "input.takeHome",
  "input.bills",
  "input.emis",
  "foir.title",
  "foir.explanation",
  "hero.usualMonth",
  "survival.plannedMonth",
  "survival.usualMonth",
  "survival.toughMonth",
] as const;

describe("core financial localization", () => {
  it("offers English, Hindi, Kannada and Tamil", () => {
    expect(LANGUAGES.map((option) => option.id)).toEqual(["en", "hi", "kn", "ta"]);
  });

  it("translates every core financial label in every language", () => {
    for (const language of LANGUAGES) {
      for (const key of CORE_KEYS) {
        const value = translate(language.id, key);
        expect(value.length).toBeGreaterThan(0);
        expect(value).not.toBe(key);
      }
    }
  });

  it("keeps the financial meaning: take-home pay, EMI and FOIR are explicit", () => {
    expect(translate("hi", "input.takeHome")).toContain("टेक-होम वेतन");
    expect(translate("kn", "input.takeHome")).toContain("ಕೈಗೆ ಸಿಗುವ ವೇತನ");
    expect(translate("ta", "input.takeHome")).toContain("கையில் கிடைக்கும் சம்பளம்");
    expect(translate("hi", "input.emis")).toContain("ईएमआई");
    expect(translate("kn", "input.emis")).toContain("ಇಎಂಐ");
    expect(translate("ta", "input.emis")).toContain("இஎம்ஐ");
    expect(translate("hi", "foir.explanation")).toContain("फिक्स्ड ऑब्लिगेशन टू इनकम रेश्यो");
  });

  it("falls back to English for an unknown key instead of rendering a blank", () => {
    expect(translate("hi", "missing.key")).toBe("missing.key");
  });
});
