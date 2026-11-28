/** Canonical order and labels for every field the audit can extract.
 * Shared by the review workspace and the confirmation payload so no field is
 * silently dropped when a user corrects an offer.
 */

export const REVIEW_FIELD_NAMES = [
  "principal",
  "emi",
  "tenure",
  "deductions",
  "processing_fee",
  "bundled_insurance",
  "stamp_duty",
  "other_charges",
  "advertised_rate",
] as const;

export type ReviewFieldName = (typeof REVIEW_FIELD_NAMES)[number];

export const FIELD_LABELS: Record<ReviewFieldName, string> = {
  principal: "Sanctioned amount",
  emi: "Monthly EMI",
  tenure: "Tenure (months)",
  deductions: "Upfront deductions",
  processing_fee: "Processing fee",
  bundled_insurance: "Insurance charge",
  stamp_duty: "Stamp duty / documentation",
  other_charges: "Other charges",
  advertised_rate: "Advertised rate (% p.a.)",
};

export const REQUIRED_FIELD_NAMES: readonly ReviewFieldName[] = [
  "principal",
  "emi",
  "tenure",
];

export const REVIEW_GROUPS: ReadonlyArray<{
  title: string;
  note: string;
  fields: readonly ReviewFieldName[];
}> = [
  {
    title: "The numbers that set your true cost",
    note: "These three must be right before any calculation runs.",
    fields: ["principal", "emi", "tenure"],
  },
  {
    title: "Deducted upfront",
    note: "The total is authoritative. Itemised fees are display-only and cannot be added again.",
    fields: ["deductions", "processing_fee", "bundled_insurance", "stamp_duty", "other_charges"],
  },
  {
    title: "Quoted rate",
    note: "Used only to compare the advertised rate with the calculated APR.",
    fields: ["advertised_rate"],
  },
];
