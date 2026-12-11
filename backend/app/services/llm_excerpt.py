"""Bounded allowlist excerpt for the external semantic audit.

The browser holds the full document. The server receives only locally
extracted/sanitized text; this module reduces it further to the rows and
clauses the semantic audit actually needs. It never selects a line merely
because it is long or unusual: every selected line must match a financial or
borrower-protection term.

If no line matches, the caller sends nothing. That is intentional: a document
with no auditable financial/clause content does not justify an external call.
"""

from __future__ import annotations

import re

MAX_EXCERPT_CHARS = 12_000
MAX_EXCERPT_LINES = 180

# Rows that carry a figure or a term the audit can reason about.
FINANCIAL_TERMS = re.compile(
    r"(?:sanction(?:ed)?|loan\s+amount|principal|disburse|emi|epi|instal?ment|tenor|tenure|"
    r"interest|apr|annual\s+percentage|rate\s+of|processing|fee|charge|insurance|premium|"
    r"stamp|deduct|net\s+disbur|repay|penal|penalty|foreclos|prepay|pre-pay|lock-?in|"
    r"cooling|look-?up|cancel|validity|kfs|key\s+facts|gst|tax|documentation|legal)",
    re.IGNORECASE,
)
# A line with a rupee/percent figure and any financial term is high value.
FIGURE = re.compile(r"(?:₹|rs\.?|inr)\s*[\d,]+(?:\.\d+)?|\b\d+(?:\.\d+)?\s*%|\b\d[\d,]{2,}", re.IGNORECASE)
CLAUSE_TERMS = re.compile(
    r"(?:insurance|penal|penalty|foreclos|prepay|pre-pay|lock-?in|cooling|look-?up|"
    r"cancel|charge|fee|interest|apr|disclos|consent|optional|mandatory)",
    re.IGNORECASE,
)


def _clean(line: str) -> str:
    return " ".join(line.replace("\u2019", "'").split()).strip()


def build_llm_excerpt(text: str, max_chars: int = MAX_EXCERPT_CHARS) -> str:
    """Return allowlisted, sanitized lines in document order.

    A line is included when it contains a financial term, or a clause term
    together with a figure. Labels alone are not enough for the clause set, so
    a bare heading ("Insurance") is excluded unless it also carries a figure.
    """
    selected: list[str] = []
    total = 0
    for raw in text.splitlines():
        line = _clean(raw)
        if not line:
            continue
        financial = bool(FINANCIAL_TERMS.search(line))
        clause = bool(CLAUSE_TERMS.search(line))
        if not (financial or (clause and FIGURE.search(line))):
            continue
        if len(selected) >= MAX_EXCERPT_LINES:
            break
        # Keep complete lines; a single overlong line is truncated rather than
        # silently dropping the row that may contain the only fee figure.
        remaining = max_chars - total
        if remaining <= 0:
            break
        if len(line) > remaining:
            line = line[: max(0, remaining - 1)].rstrip() + "…"
        selected.append(line)
        total += len(line) + 1
        if total >= max_chars:
            break
    return "\n".join(selected)
