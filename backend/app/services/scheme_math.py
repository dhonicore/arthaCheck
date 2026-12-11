"""Deterministic four-scheme EMI-delta comparison (M6/M7).

Published facts are reproduced from the official sources verified in M6; no
scheme-wide lender rate is invented. Savings are exact arithmetic at a disclosed
common reference rate (the loan's True APR) using only published benefits.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from app.services.loan_math import emi_for_rate
from app.services.rounding import format_percent_1, round_half_up

SchemeId = Literal["pm_mudra", "pmegp", "pm_svanidhi", "pmay_u2"]
LoanPurpose = Literal["business", "vending", "home", "personal"]
YesNo = Literal["yes", "no"]
SchemeArea = Literal["urban", "rural", "not_sure"]
SchemeStatus = Literal["worth_checking", "check_conditions", "not_for_this_purpose"]
BenefitKind = Literal["none", "rate_subsidy", "principal_subsidy"]

SOURCE_CHECKED_ON = "2026-11-25"


@dataclass(frozen=True)
class SchemeBenefit:
    kind: BenefitKind
    points: float = 0
    share: float = 0
    label: str = ""


@dataclass(frozen=True)
class SchemeFact:
    id: SchemeId
    name: str
    purposes: tuple[LoanPurpose, ...]
    benefit: SchemeBenefit
    comparison_cap: int | None
    document_to_verify: str
    official_url: str
    source_label: str
    verified_facts: tuple[str, ...]


GOVERNMENT_SCHEMES: tuple[SchemeFact, ...] = (
    SchemeFact(
        id="pm_mudra",
        name="PM Mudra (PMMY)",
        purposes=("business",),
        benefit=SchemeBenefit("none"),
        comparison_cap=1_000_000,
        document_to_verify="A bank/NBFC/MFI quote and the activity details for a non-farm micro enterprise.",
        official_url="https://www.mudra.org.in/offerings",
        source_label="MUDRA official offerings page",
        verified_facts=(
            "MUDRA refinances banks, NBFCs and MFIs; it does not lend directly to borrowers.",
            "Official cover: loans up to ₹10 lakh for non-corporate, non-farm micro enterprises (₹20 lakh under Tarun Plus after successful repayment of a Tarun loan).",
            "The lending institution sets the interest rate; MUDRA publishes no scheme-wide EMI or rate.",
        ),
    ),
    SchemeFact(
        id="pmegp",
        name="PMEGP",
        purposes=("business",),
        benefit=SchemeBenefit("principal_subsidy", share=0.15, label="15% general-category margin money (urban) of project cost"),
        comparison_cap=2_500_000,
        document_to_verify="A new viable project report, Udyam registration and the implementing-agency (KVIC/KVIB/DIC) decision.",
        official_url="https://www.kviconline.gov.in/pmegpeportal/jsp/SchemeFaqApplicant.html",
        source_label="KVIC PMEGP official FAQ",
        verified_facts=(
            "KVIC FAQ: general-category margin-money subsidy is 15% of project cost in urban areas and 25% in rural areas.",
            "Maximum project cost is ₹25 lakh in manufacturing and ₹10 lakh in the service sector.",
            "Assistance is for new units only; an VIII-standard pass is required above ₹10 lakh manufacturing / ₹5 lakh service project cost.",
        ),
    ),
    SchemeFact(
        id="pm_svanidhi",
        name="PM SVANidhi",
        purposes=("vending",),
        benefit=SchemeBenefit("rate_subsidy", points=7, label="7% p.a. interest subsidy on timely repayment"),
        comparison_cap=15_000,
        document_to_verify="A Certificate of Vending / Letter of Recommendation and a notified State/UT.",
        official_url="https://pmsvanidhi.mohua.gov.in/",
        source_label="MoHUA PM SVANidhi official portal",
        verified_facts=(
            "MoHUA's official portal offers collateral-free working-capital tranches of ₹15,000, ₹25,000 and ₹50,000.",
            "Official lender product sheets state a 7% p.a. interest subsidy on timely repayment; the lender's underlying rate still applies.",
            "The scheme is available only in notified States/UTs and needs a vendor survey entry or Letter of Recommendation.",
        ),
    ),
    SchemeFact(
        id="pmay_u2",
        name="PMAY-U 2.0 (ISS)",
        purposes=("home",),
        benefit=SchemeBenefit("rate_subsidy", points=4, label="4% p.a. interest subsidy on eligible housing loans"),
        comparison_cap=2_500_000,
        document_to_verify="Income self-certificate, housing-loan sanction and property/carpet-area details.",
        official_url="https://pmay-urban.gov.in/uploads/guidelines/Operational-Guidelines-of-PMAY-U-2.pdf",
        source_label="MoHUA PMAY-U 2.0 official guidelines",
        verified_facts=(
            "Official PMAY-U 2.0 guidelines: Interest Subsidy Scheme gives 4% p.a. on housing loans up to ₹25 lakh.",
            "Household income must be up to ₹9 lakh and house value up to ₹35 lakh; maximum benefit is ₹1.80 lakh release / ₹1.50 lakh NPV.",
            "PMAY-U is for acquisition/construction/enhancement of a house; routine repairs alone are not a stated purpose.",
        ),
    ),
)


@dataclass(frozen=True)
class SchemeComparisonInput:
    principal: int | None
    tenure: int | None
    apr: float | None
    purpose: LoanPurpose
    new_activity: YesNo
    has_official_document: YesNo
    annual_income: int | None = None
    area: SchemeArea = "not_sure"


@dataclass(frozen=True)
class SchemeComparisonRow:
    scheme_id: SchemeId
    status: SchemeStatus
    status_label: str
    reason: str
    reference_emi: int | None
    monthly_saving: int | None
    assumption: str | None


def _benefit_for(scheme: SchemeFact, inputs: SchemeComparisonInput) -> SchemeBenefit:
    """Published benefit for the selected conditions; never a guessed rate."""
    if scheme.id == "pmegp" and inputs.area == "rural":
        return SchemeBenefit(
            "principal_subsidy",
            share=0.25,
            label="25% general-category margin money (rural) of project cost",
        )
    return scheme.benefit


def _applicability(scheme: SchemeFact, inputs: SchemeComparisonInput) -> tuple[SchemeStatus, str]:
    if inputs.purpose not in scheme.purposes:
        return (
            "not_for_this_purpose",
            "No government credit scheme in this comparison is for an unrestricted personal loan."
            if inputs.purpose == "personal"
            else f"Published purpose does not match {inputs.purpose}.",
        )
    if inputs.has_official_document == "no":
        return "check_conditions", f"Verify first: {scheme.document_to_verify}"
    if scheme.id == "pmegp" and inputs.new_activity == "no":
        return "check_conditions", "PMEGP guidance is for new units; existing subsidy-availed units are excluded."
    if scheme.id == "pmay_u2" and inputs.annual_income is not None and inputs.annual_income > 900_000:
        return (
            "check_conditions",
            "Published PMAY-U 2.0 household income ceiling is ₹9 lakh; verify the current guideline before applying.",
        )
    if scheme.id == "pmay_u2" and inputs.annual_income is None:
        return (
            "check_conditions",
            "PMAY-U 2.0 has a ₹9 lakh household-income ceiling; confirm your income band in the official guidelines.",
        )
    if scheme.id == "pm_svanidhi" and inputs.area == "rural":
        return (
            "check_conditions",
            "PM SVANidhi is administered through notified urban local bodies; verify that your location is covered.",
        )
    return "worth_checking", "Published purpose matches. Official documents and lender decision still decide any outcome."


def _status_label(status: SchemeStatus) -> str:
    return {
        "worth_checking": "Worth checking",
        "check_conditions": "Official conditions to verify",
        "not_for_this_purpose": "Not for this purpose",
    }[status]


def compare_schemes(inputs: SchemeComparisonInput) -> list[SchemeComparisonRow]:
    principal = inputs.principal if inputs.principal is not None and inputs.principal > 0 else None
    months = inputs.tenure if inputs.tenure is not None and inputs.tenure > 0 else None
    reference_rate = (
        inputs.apr
        if inputs.apr is not None and reference_finite(inputs.apr) and inputs.apr > 0
        else None
    )

    rows: list[SchemeComparisonRow] = []
    for scheme in GOVERNMENT_SCHEMES:
        status, reason = _applicability(scheme, inputs)
        benefit = _benefit_for(scheme, inputs)
        cap = scheme.comparison_cap or 0
        comparison_principal = min(principal, cap) if principal is not None and cap > 0 else principal

        reference_emi: int | None = None
        monthly_saving: int | None = None
        assumption: str | None = None

        if status == "not_for_this_purpose" or comparison_principal is None or months is None or reference_rate is None:
            rows.append(
                SchemeComparisonRow(scheme.id, status, _status_label(status), reason, None, None, None)
            )
            continue

        baseline = emi_for_rate(comparison_principal, reference_rate, months)
        rate_text = f"this loan's True APR ({format_percent_1(reference_rate)}%)"

        if benefit.kind == "none":
            reference_emi = baseline
            monthly_saving = 0
            assumption = (
                "No scheme-wide rate subsidy is published; the lender sets the rate. "
                "₹0 is the verified benefit from official terms, not an offered rate."
            )
        elif benefit.kind == "principal_subsidy":
            subsidised_principal = round_half_up(comparison_principal * (1 - benefit.share))
            reference_emi = emi_for_rate(subsidised_principal, reference_rate, months)
            monthly_saving = (
                max(0, baseline - reference_emi) if baseline is not None and reference_emi is not None else None
            )
            assumption = (
                f"Uses {rate_text} as a common reference rate and the official {benefit.label}. "
                "Not an offer."
            )
        else:
            subsidised_rate = max(0.0, reference_rate - benefit.points)
            reference_emi = emi_for_rate(comparison_principal, subsidised_rate, months)
            monthly_saving = (
                max(0, baseline - reference_emi) if baseline is not None and reference_emi is not None else None
            )
            assumption = (
                f"Uses {rate_text} as a common reference rate less the official {benefit.label}, "
                "credited only on timely repayment. Not an offer."
            )

        rows.append(
            SchemeComparisonRow(scheme.id, status, _status_label(status), reason, reference_emi, monthly_saving, assumption)
        )
    return rows


def reference_finite(value: float) -> bool:
    import math

    return math.isfinite(value)


def should_show_govt_matcher(apr: float | None, foir_zone: str) -> bool:
    high_apr = apr is not None and reference_finite(apr) and apr > 15
    return high_apr or foir_zone in {"caution", "danger"}
