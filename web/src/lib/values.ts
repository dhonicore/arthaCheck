export type ValueState =
  | "entered"
  | "extracted_confident"
  | "extracted_uncertain"
  | "unknown";

export interface FieldValue {
  value: number | null;
  state: ValueState;
}

export type NumericInputError = "empty" | "negative" | "non_numeric" | "zero" | null;

export const UNKNOWN_VALUE = "—";

export function unknownField(): FieldValue {
  return { value: null, state: "unknown" };
}

export function enteredField(value: number | null): FieldValue {
  if (value === null || !Number.isFinite(value)) return unknownField();
  return { value, state: "entered" };
}

export function needsConfirmation(state: ValueState): boolean {
  return state === "extracted_uncertain";
}

export function isKnown(field: FieldValue): boolean {
  return field.state !== "unknown" && field.value !== null && Number.isFinite(field.value);
}

export function isPositiveKnown(field: FieldValue): boolean {
  return isKnown(field) && (field.value as number) > 0;
}

export interface LoanGate {
  principal: FieldValue;
  emi: FieldValue;
  tenure: FieldValue;
}

/**
 * Calculation is blocked only when principal, EMI or tenure is unknown or
 * invalid. Optional deductions and itemisation never gate the headline math.
 */
export function canCalculateLoan(fields: LoanGate): boolean {
  return (
    isPositiveKnown(fields.principal) &&
    isPositiveKnown(fields.emi) &&
    isPositiveKnown(fields.tenure)
  );
}

export function displayField(
  field: FieldValue,
  formatter: (value: number) => string,
): string {
  return isKnown(field) ? formatter(field.value as number) : UNKNOWN_VALUE;
}

export interface ParsedNumericInput {
  value: number | null;
  error: NumericInputError;
}

const CLEAN_MONEY = /[₹,\s]/g;
const CLEAN_RATE = /[%,\s]/g;

function baseParse(raw: string, allowEmpty: boolean, decimal: boolean): ParsedNumericInput {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: allowEmpty ? null : "empty" };
  }
  if (/^[−-]/.test(trimmed) || trimmed.includes("−")) {
    return { value: null, error: "negative" };
  }
  const cleaned = decimal ? trimmed.replace(CLEAN_RATE, "") : trimmed.replace(CLEAN_MONEY, "");
  const pattern = decimal ? /^\d*\.?\d*$/ : /^\d*$/;
  if (!pattern.test(cleaned) || cleaned === ".") {
    return { value: null, error: "non_numeric" };
  }
  if (!cleaned) {
    return { value: null, error: allowEmpty ? null : "empty" };
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    return { value: null, error: "non_numeric" };
  }
  return { value: parsed, error: null };
}

export function parseNumericInput(
  raw: string,
  options: { allowEmpty?: boolean } = {},
): ParsedNumericInput {
  return baseParse(raw, options.allowEmpty ?? false, false);
}

export function parseRateInput(
  raw: string,
  options: { allowEmpty?: boolean } = {},
): ParsedNumericInput {
  return baseParse(raw, options.allowEmpty ?? true, true);
}

export function numericErrorMessage(error: NumericInputError): string | null {
  if (error === "empty") return "Enter a value.";
  if (error === "negative") return "Use a positive number.";
  if (error === "non_numeric") return "Use numbers only.";
  if (error === "zero") return "Enter a value greater than zero.";
  return null;
}

/** Count ASCII digits in a string (grouping separators ignored). */
export function countDigits(text: string): number {
  let count = 0;
  for (const char of text) {
    if (char >= "0" && char <= "9") count += 1;
  }
  return count;
}

/**
 * Caret offset in `formatted` sitting after the same number of digits.
 * Used to restore the caret after live en-IN regrouping so typing,
 * paste and deletion keep the caret stable instead of jumping to the end.
 */
export function caretAfterDigits(formatted: string, digits: number): number {
  if (digits <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    const char = formatted[index];
    if (char >= "0" && char <= "9") {
      seen += 1;
      if (seen >= digits) return index + 1;
    }
  }
  return formatted.length;
}
