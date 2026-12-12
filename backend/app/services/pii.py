"""Privacy scrubber shared by the browser and the server (TS mirror in
``web/src/lib/pii-scrubber.ts``).

Design rules:
* Redaction is explicit and local; it is **not** claimed to be anonymisation.
* Every pattern is either identifier-shaped or anchored to a PII label, so
  financial rows (sanctioned amount, EMI, tenure, fees) are not destroyed.
* After masking, a residual scan looks for high-confidence identifiers that
  survived. A residual makes ``safe_to_transmit`` false; callers must not send
  the text to an external model.
* ``ran`` states that the pass executed. ``performed`` keeps the historical
  meaning "at least one identifier was found and masked" for compatibility.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

# Ordered: identifiers before the generic account pattern so that a 12-digit
# Aadhaar is labelled Aadhaar, not Account.
_IDENTIFIERS: tuple[tuple[str, re.Pattern[str], str], ...] = (
    ("PAN", re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b", re.IGNORECASE), "PAN-XXXXX"),
    ("Aadhaar", re.compile(r"\b\d{4}[ -]?\d{4}[ -]?\d{4}\b"), "AADHAAR-XXXX"),
    (
        "Phone",
        re.compile(r"(?:\+?91[ -]?)?(?:\b0)?\b[6-9]\d{4}[ -]?\d{5}\b"),
        "PHONE-XXXXXX",
    ),
    (
        "Phone",
        re.compile(
            r"(?i:\b(?:phone|mobile|contact|tel|telephone|whatsapp)"
            r"(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)"
            r"((?:\+?91[ -]?)?\d[\d \t-]{7,14}\d)"
        ),
        "PHONE-XXXXXX",
    ),
    (
        "Email",
        re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE),
        "[redacted-email]",
    ),
    (
        "Account",
        re.compile(
            r"(?i:\b(?:bank[ \t]+)?(?:account|a/c|acct)(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)"
            r"(\d[\d \t-]{6,25}\d)"
        ),
        "ACCT-XXXXXX",
    ),
    ("Account", re.compile(r"\b\d{9,18}(?:[ \t-]\d+)*\b"), "ACCT-XXXXXX"),
    (
        "IFSC",
        re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", re.IGNORECASE),
        "IFSC-XXXXXX",
    ),
    (
        "Card",
        re.compile(
            r"(?i:\b(?:card|credit[ \t]+card|debit[ \t]+card)(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)"
            r"((?:\d[ -]?){13,19})"
        ),
        "CARD-XXXXXX",
    ),
    (
        "Passport",
        re.compile(
            r"(?i:\bpassport(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)([A-Z][0-9]{7})"
        ),
        "PASSPORT-XXXX",
    ),
    (
        "Voter ID",
        re.compile(
            r"(?i:\b(?:voter|epic)(?:[ \t]*(?:id|no\.?|number|#))?[ \t]*[:=-]?[ \t]*)([A-Z]{3}[0-9]{7})"
        ),
        "VOTER-XXXX",
    ),
    (
        "Driving licence",
        re.compile(
            r"(?i:\b(?:driving|driver'?s?)[ \t]*(?:licence|license)"
            r"(?:[ \t]*(?:no\.?|number|#))?[ \t]*[:=-]?[ \t]*)([A-Z]{2}[ -]?\d{2}[ -]?\d{4}[ -]?\d{7})"
        ),
        "DL-XXXX",
    ),
    (
        "Customer ID",
        re.compile(
            r"(?i:\b(?:customer|client|borrower|loan|application|app|reference|member)"
            r"(?:[ \t]*(?:id|no\.?|number|#|account))?[ \t]*[:=-][ \t]*)([A-Z0-9][A-Z0-9/_-]{5,24})"
        ),
        "ID-XXXXXX",
    ),
)

# Label-anchored name/address/DOB patterns preserve the label so a reader still
# knows what was redacted. The capture is the sensitive value.
_NAME_LABEL = re.compile(
    r"(?i:\b(?:name|borrower|applicant|co-applicant|co-borrower|guarantor|customer[ \t]+name|full[ \t]+name"
    r"|name[ \t]+of[ \t]+(?:the[ \t]+)?(?:borrower|applicant|customer|co-applicant|co-borrower))[ \t]*[:=-][ \t]*)"
    r"([A-Z][A-Za-z.'-]+(?:[ \t]+[A-Z][A-Za-z.'-]+){0,4})"
)
_HONORIFIC_NAME = re.compile(
    r"\b(?:Mr|Mrs|Ms|Dr|Shri|Smt|Sri)\.?[ \t]+([A-Z][A-Za-z.'-]+(?:[ \t]+[A-Z][A-Za-z.'-]+){0,3})"
)
_ADDRESS = re.compile(
    r"(?i:\b(?:residential|communication|permanent|current|postal|address)"
    r"[ \t]*[:=-][ \t]*)([^\n]{6,180})"
)
_PIN_LABEL = re.compile(r"(?i:\b(?:pin|pincode|pin[ \t]+code|postal[ \t]+code)[ \t]*[:=-]?[ \t]*)(\d{6})\b")
_DOB = re.compile(
    r"(?i:\b(?:dob|date[ \t]+of[ \t]+birth|born)[ \t]*[:=-]?[ \t]*)("
    r"\d{1,2}[/-]\d{1,2}[/-]\d{2,4}"
    r"|\d{1,2}[ -](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ -]\d{2,4}"
    r"|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ -]\d{1,2},?[ \t]*\d{4}"
    r")"
)

MASK_BY_CATEGORY = {
    name: mask for name, _pattern, mask in _IDENTIFIERS
} | {
    "Name": "[redacted-name]",
    "Address": "[redacted-address]",
    "DOB": "[redacted-dob]",
}

_RESIDUAL = (
    ("PAN", re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b", re.IGNORECASE)),
    ("Aadhaar", re.compile(r"\b\d{4}[ -]?\d{4}[ -]?\d{4}\b")),
    ("Phone", re.compile(r"(?:\+?91[ -]?)?(?:\b0)?\b[6-9]\d{4}[ -]?\d{5}\b")),
    ("Email", re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)),
    ("IFSC", re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", re.IGNORECASE)),
    (
        "Long digit run",
        # Any 12+ contiguous digits is identifier-shaped; Indian money is
        # written with separators (1,00,000), so this is a safe fail-closed cue.
        re.compile(r"(?<!\d)\d{12,}(?!\d)"),
    ),
    (
        "Name label",
        re.compile(
            r"(?i:\b(?:name|borrower|applicant|co-applicant|co-borrower|guarantor"
            r"|name\s+of\s+(?:the\s+)?(?:borrower|applicant|customer))\s*[:=-]\s*)"
            r"(?!\[redacted)([A-Za-z])"
        ),
    ),
    (
        "Address label",
        re.compile(
            r"(?i:\b(?:residential|communication|permanent|current|postal|address)"
            r"\s*[:=-]\s*)(?!\[redacted)([^\s])"
        ),
    ),
    (
        "DOB",
        re.compile(
            r"(?i:\b(?:dob|date\s+of\s+birth|born)\s*[:=-]?\s*)(?!\[redacted)(\d|[A-Za-z])"
        ),
    ),
    (
        "Account label",
        re.compile(
            r"(?i:\b(?:bank[ \t]+)?(?:account|a/c|acct)"
            r"(?:\s*(?:no\.?|number|#))?\s*[:=-]?\s*)(?!ACCT-|\[redacted)(\d)"
        ),
    ),
    (
        "Phone label",
        re.compile(
            r"(?i:\b(?:phone|mobile|contact|tel|telephone|whatsapp)"
            r"(?:\s*(?:no\.?|number|#))?\s*[:=-]?\s*)(?!PHONE-|\[redacted)(\d)"
        ),
    ),
    (
        "Card label",
        re.compile(
            r"(?i:\b(?:card|credit[ \t]+card|debit[ \t]+card)"
            r"(?:\s*(?:no\.?|number|#))?\s*[:=-]?\s*)(?!CARD-|\[redacted)(\d)"
        ),
    ),
    (
        "PIN",
        re.compile(r"(?i:\b(?:pin|pincode|pin\s+code|postal\s+code)\s*[:=-]?\s*)(?!\[redacted)(\d{4,6})"),
    ),
)


@dataclass(frozen=True)
class ScrubResult:
    text: str
    categories: tuple[str, ...]
    performed: bool
    ran: bool = True
    residual_categories: tuple[str, ...] = ()

    @property
    def safe_to_transmit(self) -> bool:
        return self.ran and not self.residual_categories


def _mask_pattern(
    text: str,
    pattern: re.Pattern[str],
    mask: str,
    category: str,
    found: set[str],
) -> str:
    """Mask the captured group when present, otherwise the whole match."""

    def replace(match: re.Match[str]) -> str:
        found.add(category)
        if match.re.groups and match.lastindex and match.lastindex >= 1:
            whole = match.group(0)
            start = match.start(1) - match.start(0)
            end = match.end(1) - match.start(0)
            return whole[:start] + mask + whole[end:]
        return mask

    return pattern.sub(replace, text)


def _residual_categories(text: str) -> tuple[str, ...]:
    found: list[str] = []
    for name, pattern in _RESIDUAL:
        if pattern.search(text):
            found.append(name)
    return tuple(dict.fromkeys(found))


def scrub_pii(text: str) -> ScrubResult:
    """Mask detected identifiers and report whether the result is safe to send.

    The function never raises on ordinary strings. A caller that receives an
    exception (e.g. an unexpected regex engine failure) must treat the text as
    unsafe and must not transmit it.
    """
    result = text
    found: set[str] = set()

    for name, pattern, mask in _IDENTIFIERS:
        result = _mask_pattern(result, pattern, mask, name, found)

    result = _mask_pattern(result, _NAME_LABEL, MASK_BY_CATEGORY["Name"], "Name", found)
    result = _mask_pattern(result, _HONORIFIC_NAME, MASK_BY_CATEGORY["Name"], "Name", found)
    result = _mask_pattern(result, _ADDRESS, MASK_BY_CATEGORY["Address"], "Address", found)
    result = _mask_pattern(result, _PIN_LABEL, "[redacted-pin]", "Address", found)
    result = _mask_pattern(result, _DOB, MASK_BY_CATEGORY["DOB"], "DOB", found)

    residual = _residual_categories(result)
    categories = tuple(dict.fromkeys(found))
    return ScrubResult(
        text=result,
        categories=categories,
        performed=bool(categories),
        ran=True,
        residual_categories=residual,
    )
