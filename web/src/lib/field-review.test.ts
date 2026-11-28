import { describe, expect, it } from "vitest";
import fixture from "./__fixtures__/audit-response.json";
import {
  citationTargetFromField,
  deductionPrefill,
  formatReviewValue,
  hasEditedDraft,
  parseReviewInput,
  unconfirmedRequiredFields,
} from "./field-review";
import { REVIEW_FIELD_NAMES } from "./review-fields";
import { buildDeductionRows, calculateReceipt, gstFor } from "./receipt";
import type { AuditResponse } from "./m8-types";

// Deterministic fixtures captured from backend text extraction. They are not
// live Gemini output and make no claim about AI verification.
const pasted = fixture.pasted as unknown as AuditResponse;
const document = fixture.document as unknown as AuditResponse;

describe("document intelligence field review (deterministic fixtures)", () => {
  it("covers every field in the extraction schema", () => {
    expect(REVIEW_FIELD_NAMES).toHaveLength(9);
    for (const name of REVIEW_FIELD_NAMES) {
      expect(name in document.fields).toBe(true);
      expect(name in pasted.fields).toBe(true);
    }
  });

  it("blocks only uncertain or missing required fields", () => {
    expect(unconfirmedRequiredFields(pasted.fields)).toEqual(["principal", "emi", "tenure"]);
    expect(unconfirmedRequiredFields(document.fields)).toEqual([]);
    const withOptionalVerify = {
      ...document.fields,
      advertised_rate: { ...document.fields.advertised_rate, confidence: "verify" as const },
    };
    expect(unconfirmedRequiredFields(withOptionalVerify)).toEqual([]);
    const missingEmi = {
      ...document.fields,
      emi: { ...document.fields.emi, value: null, confidence: "verify" as const },
    };
    expect(unconfirmedRequiredFields(missingEmi)).toEqual(["emi"]);
  });

  it("prefills itemisation only when every mapping is unambiguous", () => {
    const result = deductionPrefill(document.fields, document.fields.deductions.value);
    expect(result.ambiguous).toBe(false);
    expect(result.breakdown).toEqual({
      processingFee: 0,
      bundledInsurance: 4800,
      stampDuty: 0,
      other: 0,
    });
    expect(deductionPrefill(pasted.fields, pasted.fields.deductions.value).breakdown).toBeNull();
    expect(
      deductionPrefill(document.fields, document.fields.deductions.value! - 1).ambiguous,
    ).toBe(true);
  });

  it("never double counts fees or changes the deterministic APR", () => {
    const total = document.fields.deductions.value!;
    const prefill = deductionPrefill(document.fields, total);
    const { specified, unspecified, overflow } = buildDeductionRows(prefill.breakdown!, total);
    expect(specified).toBe(total);
    expect(unspecified).toBe(0);
    expect(overflow).toBe(0);
    const result = calculateReceipt({
      principal: document.fields.principal.value!,
      emi: document.fields.emi.value!,
      tenure: document.fields.tenure.value!,
      deductions: total,
    });
    expect(result.netCash).toBe(95_200);
    expect(result.trueApr).not.toBeNull();
    expect(gstFor(prefill.breakdown!.processingFee)).toBe(0);
  });

  it("maps field provenance into a clause viewer target", () => {
    const target = citationTargetFromField("principal", document.fields.principal, "digital_pdf_text");
    expect(target.clauseQuote).toBe(document.fields.principal.source!.quote);
    expect(target.clauseBox?.page).toBe(1);
    expect(target.sourceType).toBe("digital_pdf_text");
    expect(citationTargetFromField("stamp_duty", pasted.fields.stamp_duty).clauseQuote).toBe("");
  });

  it("distinguishes missing, extracted and user-edited values", () => {
    expect(parseReviewInput("₹1,00,000")).toBe(100_000);
    expect(parseReviewInput("")).toBeNull();
    expect(parseReviewInput("-5")).toBeNull();
    expect(hasEditedDraft(document.fields.principal, "100000")).toBe(false);
    expect(hasEditedDraft(document.fields.principal, "₹1,01,000")).toBe(true);
    expect(hasEditedDraft(pasted.fields.stamp_duty, "")).toBe(false);
    expect(hasEditedDraft(pasted.fields.stamp_duty, "0")).toBe(true);
    expect(formatReviewValue("principal", null)).toBe("—");
    expect(formatReviewValue("tenure", 24)).toBe("24 months");
    expect(formatReviewValue("advertised_rate", 14)).toBe("14%");
  });
});
