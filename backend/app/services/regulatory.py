"""Deterministic RBI rule checks and clause matches.

These checks run alongside the Gemini semantic pass; they never replace it and
never claim a legal violation. Statuses distinguish an explicit text
contradiction from an item that must be verified in the full KFS.
"""

from __future__ import annotations

import re
from typing import Literal

from app.schemas.ingestion import FieldSource, RuleCheckSchema, SemanticFlagSchema
from app.services.ingestion import find_quote_source
from app.services.ingestion import TextSpan
from app.services.rbi_citations import RBI_CITATIONS
from app.services.rounding import round_half_up

MONEY = re.compile(r"(?:Rs\.?|₹)\s*([\d,]+(?:\.\d+)?)", re.IGNORECASE)
RATE = re.compile(r"([\d.]+)\s*%(?:\s*p\.?a\.?)?", re.IGNORECASE)
WORKING_DAYS = re.compile(r"(?:valid(?:ity)?[^\n]*?)(\d+)\s+working days", re.IGNORECASE)
BLOCKED_COOLING = re.compile(r"cannot be cancelled|no cooling|non-?cancellable", re.IGNORECASE)


def _find_line(text: str, pattern: re.Pattern[str]) -> str | None:
    for line in text.splitlines():
        if pattern.search(line):
            return line.strip()
    return None


def _money(line: str | None) -> int | None:
    if not line:
        return None
    match = MONEY.search(line)
    if not match:
        return None
    try:
        return round_half_up(float(match.group(1).replace(",", "")))
    except ValueError:
        return None


def _rate(line: str | None) -> float | None:
    if not line:
        return None
    match = RATE.search(line)
    if not match:
        return None
    try:
        value = float(match.group(1))
        return value if value >= 0 else None
    except ValueError:
        return None


def deterministic_checks(text: str) -> list[RuleCheckSchema]:
    citation = RBI_CITATIONS["kfsValidity"]
    validity = WORKING_DAYS.search(text)
    days = int(validity.group(1)) if validity else None
    quote_check = RuleCheckSchema(
        id="quote_validity",
        label="3-working-day quote validity",
        status="confirmed" if days is not None and days < 3 else "potential" if days is None else "pass",
        detail=(
            "No quote-validity period was found. Verify the KFS proposal date and validity."
            if days is None
            else f"The offer states {days} working days; RBI requires at least three for tenors of seven days or more."
            if days < 3
            else f"The offer states {days} working days, meeting the three-working-day minimum."
        ),
        citation_id="kfsValidity",
        official_url=citation.url,
    )

    cooling_discovered = bool(re.search(r"cooling-?off|look-?up period", text, re.IGNORECASE))
    blocked = bool(BLOCKED_COOLING.search(text))
    cooling_check = RuleCheckSchema(
        id="cooling_off_disclosure",
        label="Cooling-off window disclosure",
        status="confirmed" if blocked else "potential" if not cooling_discovered else "pass",
        detail=(
            "The text removes the cooling-off exit. RBI requires an explicit penalty-free exit option."
            if blocked
            else "No cooling-off wording was found. Check the KFS for the exit window."
            if not cooling_discovered
            else "A cooling-off reference was found; confirm the exact period in the KFS."
        ),
        citation_id="digitalLendingCoolingOff",
        official_url=RBI_CITATIONS["digitalLendingCoolingOff"].url,
    )

    unstated = bool(
        re.search(
            r"may be levied|at the lender's discretion|other charges as per|not mentioned in (?:this|the) kfs",
            text,
            re.IGNORECASE,
        )
    )
    charges_check = RuleCheckSchema(
        id="unstated_charges",
        label="No unstated charges",
        status="confirmed" if unstated else "potential",
        detail=(
            "The text allows charges beyond the disclosed KFS. RBI says undeclared charges cannot be levied without explicit consent."
            if unstated
            else "No explicit undeclared-charge wording was found. Verify the full fee schedule in the KFS."
        ),
        citation_id="kfsUnstatedCharges",
        official_url=RBI_CITATIONS["kfsUnstatedCharges"].url,
    )
    return [quote_check, cooling_check, charges_check]


def deterministic_flags(
    text: str,
    spans: tuple[TextSpan, ...],
    *,
    principal: int,
    emi: int,
    source_type: str = "digital_pdf_text",
) -> list[SemanticFlagSchema]:
    flags: list[SemanticFlagSchema] = []

    def add(
        family: Literal["bundled_insurance", "penal_charges", "foreclosure_lockin", "cooling_off"],
        line: str | None,
        severity: Literal["amber", "danger"],
        status: Literal["potential", "confirmed"],
        title: str,
        explanation: str,
        impact: int | None,
        impact_label: str,
        citation_id: str,
    ) -> None:
        if not line:
            return
        located = find_quote_source(spans, line) if spans else None
        source = (
            located
            if located is not None and located.box is not None
            else FieldSource(
                source_type=source_type,  # type: ignore[arg-type]
                quote=line,
                coordinate_reliable=False,
            )
        )
        flags.append(
            SemanticFlagSchema(
                id=family,
                family=family,
                severity=severity,
                status=status,
                explanation=explanation,
                clause_quote=line,
                rupee_impact=impact,
                rupee_impact_label=f"₹{impact:,} {impact_label}" if impact is not None else impact_label,
                citation_id=citation_id,  # type: ignore[arg-type]
                confidence="high" if status == "confirmed" else "verify",
                source=source,
                detection="clause_text_match",
            )
        )

    insurance = _find_line(text, re.compile(r"insurance", re.IGNORECASE))
    add(
        "bundled_insurance",
        insurance,
        "amber",
        "potential",
        "Insurance charge on the loan",
        "The clause adds an insurance charge to the loan. Check whether it is optional and included in APR before accepting.",
        _money(insurance),
        "quoted insurance premium",
        "kfsInsurance",
    )

    penal = _find_line(text, re.compile(r"penal interest|penal rate|additional interest", re.IGNORECASE))
    penal_rate = _rate(penal)
    add(
        "penal_charges",
        penal,
        "danger",
        "confirmed",
        "Penal interest instead of penal charges",
        "RBI says a default penalty must be a penal charge, not extra interest added to the rate and capitalised.",
        round_half_up((emi * penal_rate) / 100 / 12) if penal_rate is not None else None,
        "estimated for one overdue EMI",
        "penalCharges",
    )

    foreclosure = _find_line(text, re.compile(r"foreclosure charge|pre-?payment penalty|lock-?in period", re.IGNORECASE))
    fore_rate = _rate(foreclosure)
    fore_value = _money(foreclosure)
    fore_impact = (
        round_half_up((principal * fore_rate) / 100)
        if fore_rate is not None
        else fore_value
    )
    floating = bool(re.search(r"floating", text, re.IGNORECASE))
    add(
        "foreclosure_lockin",
        foreclosure,
        "danger" if floating else "amber",
        "confirmed" if floating else "potential",
        "Foreclosure charge on a floating-rate loan" if floating else "Foreclosure or lock-in clause",
        (
            "RBI directions bar prepayment charges and minimum lock-in on floating-rate individual loans for non-business purposes. Confirm borrower type, loan purpose and RE category against the KFS."
            if floating
            else "Check the rate type and KFS disclosure before accepting this foreclosure charge."
        ),
        fore_impact,
        "disclosed charge on the sanctioned amount",
        "prePaymentCharges",
    )

    cooling = _find_line(text, re.compile(r"cannot be cancelled|no cooling|non-?cancellable", re.IGNORECASE))
    blocked = bool(cooling and BLOCKED_COOLING.search(cooling))
    add(
        "cooling_off",
        cooling,
        "danger" if blocked else "amber",
        "confirmed" if blocked else "potential",
        "Cooling-off exit is blocked" if blocked else "Cooling-off disclosure to verify",
        (
            "RBI Digital Lending Directions require an explicit penalty-free exit option during the initial cooling-off period (minimum one day, Board-determined; reasonable disclosed one-time processing fee may be retained)."
            if blocked
            else "Confirm the lender's cooling-off period and penalty-free exit terms in the KFS."
        ),
        emi,
        "one EMI at risk if the exit is blocked",
        "digitalLendingCoolingOff",
    )

    priority = {"penal_charges": 0, "foreclosure_lockin": 1, "cooling_off": 2, "bundled_insurance": 3}
    flags.sort(key=lambda flag: (flag.severity != "danger", flag.status != "confirmed", priority[flag.family]))
    return flags[:4]


def merge_flags(
    deterministic: list[SemanticFlagSchema],
    semantic: list[SemanticFlagSchema],
) -> list[SemanticFlagSchema]:
    """One flag per family; semantic findings take precedence over text matches."""
    merged: dict[str, SemanticFlagSchema] = {flag.family: flag for flag in deterministic}
    for flag in semantic:
        current = merged.get(flag.family)
        if current is None or (flag.confidence == "high" and current.confidence == "verify"):
            merged[flag.family] = flag
    flags = sorted(
        merged.values(),
        key=lambda flag: (flag.severity != "danger", flag.status != "confirmed", flag.family),
    )
    return flags[:4]
