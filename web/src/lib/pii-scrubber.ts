/**
 * Local PII scrubber. Runs in the browser before any network call.
 *
 * This is pattern/context redaction, not guaranteed anonymisation. The result
 * carries `safeToTransmit`; callers must not send text to the audit API when
 * it is false or when the scrub throws. Manual entry remains available.
 */

export interface ScrubResult {
  text: string;
  /** At least one identifier was found and masked. */
  scrubbed: boolean;
  redactions: string[];
  /** High-confidence identifiers that survived the mask pass. */
  residualCategories: string[];
  /** False means: do not transmit this text to the backend or an AI model. */
  safeToTransmit: boolean;
}

interface IdentifierPattern {
  name: string;
  regex: RegExp;
  mask: string;
  /** True when the first capture group is the sensitive value. */
  capture: boolean;
}

// Ordered: identifiers before the generic account pattern so that a 12-digit
// Aadhaar is labelled Aadhaar, not Account.
const IDENTIFIERS: IdentifierPattern[] = [
  { name: "PAN", regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi, mask: "PAN-XXXXX", capture: false },
  { name: "Aadhaar", regex: /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g, mask: "AADHAAR-XXXX", capture: false },
  {
    name: "Phone",
    regex: /(?:\+?91[ -]?)?(?:\b0)?\b[6-9]\d{4}[ -]?\d{5}\b/g,
    mask: "PHONE-XXXXXX",
    capture: false,
  },
  {
    name: "Phone",
    regex:
      /(?:\b(?:phone|mobile|contact|tel|telephone|whatsapp)(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)((?:\+?91[ -]?)?\d[\d \t-]{7,14}\d)/gi,
    mask: "PHONE-XXXXXX",
    capture: true,
  },
  {
    name: "Email",
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    mask: "[redacted-email]",
    capture: false,
  },
  {
    name: "Account",
    regex:
      /(?:\b(?:bank[ \t]+)?(?:account|a\/c|acct)(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)(\d[\d \t-]{6,25}\d)/gi,
    mask: "ACCT-XXXXXX",
    capture: true,
  },
  { name: "Account", regex: /\b\d{9,18}(?:[ \t-]\d+)*\b/g, mask: "ACCT-XXXXXX", capture: false },
  { name: "IFSC", regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, mask: "IFSC-XXXXXX", capture: false },
  {
    name: "Card",
    regex:
      /(?:\b(?:card|credit[ \t]+card|debit[ \t]+card)(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)((?:\d[ -]?){13,19})/gi,
    mask: "CARD-XXXXXX",
    capture: true,
  },
  {
    name: "Passport",
    regex: /(?:\bpassport(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)([A-Z][0-9]{7})/gi,
    mask: "PASSPORT-XXXX",
    capture: true,
  },
  {
    name: "Voter ID",
    regex: /(?:\b(?:voter|epic)(?:[ \t]*(?:id|no\.?|number|#))?[ \t]*[:=-]?[ \t]*)([A-Z]{3}[0-9]{7})/gi,
    mask: "VOTER-XXXX",
    capture: true,
  },
  {
    name: "Driving licence",
    regex:
      /(?:\b(?:driving|driver'?s?)[ \t]*(?:licence|license)(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)([A-Z]{2}[ -]?\d{2}[ -]?\d{4}[ -]?\d{7})/gi,
    mask: "DL-XXXX",
    capture: true,
  },
  {
    name: "Customer ID",
    regex:
      /(?:\b(?:customer|client|borrower|loan|application|app|reference|member)(?:[ \t]*(?:id|no\.?|number|#|account))?[ \t]*[:=-][ \t]*)([A-Z0-9][A-Z0-9/_-]{5,24})/gi,
    mask: "ID-XXXXXX",
    capture: true,
  },
];

const NAME_LABEL =
  /(?:\b(?:name|borrower|applicant|co-applicant|co-borrower|guarantor|customer[ \t]+name|full[ \t]+name|name[ \t]+of[ \t]+(?:the[ \t]+)?(?:borrower|applicant|customer|co-applicant|co-borrower))[ \t]*[:=-][ \t]*)([A-Z][A-Za-z.'-]+(?:[ \t]+[A-Z][A-Za-z.'-]+){0,4})/gi;
const HONORIFIC_NAME = /\b(?:Mr|Mrs|Ms|Dr|Shri|Smt|Sri)\.?[ \t]+([A-Z][A-Za-z.'-]+(?:[ \t]+[A-Z][A-Za-z.'-]+){0,3})/gi;
const ADDRESS =
  /(?:\b(?:residential|communication|permanent|current|postal|address)[ \t]*[:=-][ \t]*)([^\n]{6,180})/gi;
const PIN_LABEL = /(?:\b(?:pin|pincode|pin[ \t]+code|postal[ \t]+code)[ \t]*[:=-]?[ \t]*)(\d{6})\b/gi;
const DOB =
  /(?:\b(?:dob|date[ \t]+of[ \t]+birth|born)[ \t]*[:=-]?[ \t]*)(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}[ -](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ -]\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ -]\d{1,2},?[ \t]*\d{4})/gi;

const RESIDUAL: { name: string; regex: RegExp }[] = [
  { name: "PAN", regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi },
  { name: "Aadhaar", regex: /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g },
  { name: "Phone", regex: /(?:\+?91[ -]?)?(?:\b0)?\b[6-9]\d{4}[ -]?\d{5}\b/g },
  { name: "Email", regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  { name: "IFSC", regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi },
  { name: "Long digit run", regex: /(?<!\d)\d{12,}(?!\d)/g },
  {
    name: "Name label",
    regex:
      /(?:\b(?:name|borrower|applicant|co-applicant|co-borrower|guarantor|name\s+of\s+(?:the\s+)?(?:borrower|applicant|customer))\s*[:=-]\s*)(?!\[redacted)([A-Za-z])/gi,
  },
  {
    name: "Address label",
    regex:
      /(?:\b(?:residential|communication|permanent|current|postal|address)\s*[:=-]\s*)(?!\[redacted)([^\s])/gi,
  },
  {
    name: "DOB",
    regex: /(?:\b(?:dob|date\s+of\s+birth|born)\s*[:=-]?\s*)(?!\[redacted)(\d|[A-Za-z])/gi,
  },
  {
    name: "Account label",
    regex:
      /(?:\b(?:bank\s+)?(?:account|a\/c|acct)(?:\s*(?:no\.?|number|#))?\s*[:=-]?\s*)(?!ACCT-|\[redacted)(\d)/gi,
  },
  {
    name: "Phone label",
    regex:
      /(?:\b(?:phone|mobile|contact|tel|telephone|whatsapp)(?:\s*(?:no\.?|number|#))?\s*[:=-]?\s*)(?!PHONE-|\[redacted)(\d)/gi,
  },
  {
    name: "Card label",
    regex:
      /(?:\b(?:card|credit\s+card|debit\s+card)(?:\s*(?:no\.?|number|#))?\s*[:=-]?\s*)(?!CARD-|\[redacted)(\d)/gi,
  },
  {
    name: "PIN",
    regex: /(?:\b(?:pin|pincode|pin\s+code|postal\s+code)\s*[:=-]?\s*)(?!\[redacted)(\d{4,6})/gi,
  },
];

function maskCapture(
  text: string,
  regex: RegExp,
  mask: string,
  redactions: string[],
  name: string,
): string {
  return text.replace(regex, (match, capture: string) => {
    redactions.push(name);
    if (!capture) return mask;
    const start = match.lastIndexOf(capture);
    return match.slice(0, start) + mask + match.slice(start + capture.length);
  });
}

function maskAll(
  text: string,
  regex: RegExp,
  mask: string,
  redactions: string[],
  name: string,
): string {
  return text.replace(regex, () => {
    redactions.push(name);
    return mask;
  });
}

function residualCategories(text: string): string[] {
  const found: string[] = [];
  for (const { name, regex } of RESIDUAL) {
    regex.lastIndex = 0;
    if (regex.test(text)) found.push(name);
  }
  return [...new Set(found)];
}

export function scrubPii(input: string): ScrubResult {
  const redactions: string[] = [];
  let text = input;

  for (const { name, regex, mask, capture } of IDENTIFIERS) {
    regex.lastIndex = 0;
    text = capture
      ? maskCapture(text, regex, mask, redactions, name)
      : maskAll(text, regex, mask, redactions, name);
  }

  text = maskCapture(text, NAME_LABEL, "[redacted-name]", redactions, "Name");
  text = maskCapture(text, HONORIFIC_NAME, "[redacted-name]", redactions, "Name");
  text = maskCapture(text, ADDRESS, "[redacted-address]", redactions, "Address");
  text = maskCapture(text, PIN_LABEL, "[redacted-pin]", redactions, "Address");
  text = maskCapture(text, DOB, "[redacted-dob]", redactions, "DOB");

  const residual = residualCategories(text);
  const unique = [...new Set(redactions)];
  return {
    text,
    scrubbed: unique.length > 0,
    redactions: unique,
    residualCategories: residual,
    safeToTransmit: residual.length === 0,
  };
}

export function hasResidualPii(text: string): boolean {
  return residualCategories(text).length > 0;
}
