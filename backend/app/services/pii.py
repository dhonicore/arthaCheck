"""Defence-in-depth PII scrubber. The browser already scrubs; this server pass
ensures nothing identifiable is sent to the external Gemini API."""

from __future__ import annotations

import re
from dataclasses import dataclass

PATTERNS = (
    ("PAN", re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b")),
    ("Aadhaar", re.compile(r"\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b")),
    ("Phone", re.compile(r"(?:\+91[-\s]?)?(?:\b0)?\b[6-9]\d{4}[-\s]?\d{5}\b")),
    ("Account", re.compile(r"\b\d{9,18}(?:[-\s]\d+)*\b")),
    ("Name", re.compile(r"(?:name\s*[:=]\s*)([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3})", re.IGNORECASE)),
)
MASKS = {
    "PAN": "PAN-XXXXX",
    "Aadhaar": "AADHAAR-XXXX",
    "Phone": "PHONE-XXXXXX",
    "Account": "ACCT-XXXXXX",
    "Name": "Name: [redacted]",
}


@dataclass(frozen=True)
class ScrubResult:
    text: str
    categories: tuple[str, ...]
    performed: bool


def scrub_pii(text: str) -> ScrubResult:
    result = text
    found: list[str] = []
    for name, pattern in PATTERNS:
        if name == "Name":
            result = pattern.sub("Name: [redacted]", result)
        else:
            result = pattern.sub(MASKS[name], result)
        if pattern.search(text):
            found.append(name)
    return ScrubResult(result, tuple(dict.fromkeys(found)), bool(found))
