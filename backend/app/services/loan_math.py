"""Net disbursal, deterministic IRR/True APR, EMI and repayment math.

Every function here is pure. The only consumer is the FastAPI layer and tests;
no LLM prompt, database trigger or React component performs these operations.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Literal

from app.services.rounding import GST_RATE, format_percent_1, round_half_up


@dataclass(frozen=True)
class DeductionBreakdown:
    processing_fee: int = 0
    bundled_insurance: int = 0
    stamp_duty: int = 0
    other: int = 0


@dataclass(frozen=True)
class NetDisbursalResult:
    principal: int
    processing_fee: int
    gst: int
    bundled_insurance: int
    stamp_duty: int
    other: int
    total_deductions: int
    net_cash: int


@dataclass(frozen=True)
class AprResult:
    ok: bool
    apr: float | None = None
    error_code: str | None = None
    message: str | None = None


APR_RECONCILIATION_TOLERANCE_POINTS = 0.25


@dataclass(frozen=True)
class AprReconciliation:
    """Stated rate vs the APR computed from actual cash flows.

    The comparison is only meaningful when the computed APR uses the same
    cash-flow basis as the stated rate. Upfront deductions change that basis,
    so a fee-inclusive APR is reported as not comparable instead of being
    called a mismatch.
    """

    status: Literal["matches", "differs", "cannot_compare"]
    stated_apr: float | None
    computed_apr: float | None
    difference_points: float | None
    tolerance_points: float
    detail: str


@dataclass(frozen=True)
class FlatRatePattern:
    """A quote whose total interest matches flat-rate arithmetic."""

    detected: bool
    stated_apr: float | None
    flat_interest: int | None
    actual_interest: int | None
    equivalent_reducing_apr: float | None
    detail: str


@dataclass(frozen=True)
class LoanResult:
    principal: int
    deductions: int
    net_cash: int
    total_payback: int
    total_interest_and_fees: int
    true_apr: float | None
    effective_annual_yield: float | None
    apr_error: str | None
    tenure: int
    emi: int
    foreclosure_penalty: int = 0


def gst_for(processing_fee: int) -> int:
    """GST is 18% of the processing fee only, rounded half-up to whole rupees."""
    if processing_fee <= 0:
        return 0
    return round_half_up(processing_fee * GST_RATE)


def net_disbursal(principal: int, breakdown: DeductionBreakdown) -> NetDisbursalResult:
    """Product §5 formula: P − (F_proc + GST18% + I_bundled + C_other)."""
    if principal < 0:
        raise ValueError("principal must be non-negative")
    gst = gst_for(breakdown.processing_fee)
    total = (
        breakdown.processing_fee
        + gst
        + breakdown.bundled_insurance
        + breakdown.stamp_duty
        + breakdown.other
    )
    return NetDisbursalResult(
        principal=principal,
        processing_fee=breakdown.processing_fee,
        gst=gst,
        bundled_insurance=breakdown.bundled_insurance,
        stamp_duty=breakdown.stamp_duty,
        other=breakdown.other,
        total_deductions=total,
        net_cash=max(0, principal - total),
    )


def present_value_factor(monthly_rate: float, tenure: int) -> float:
    if monthly_rate == 0:
        return float(tenure)
    return (1 - math.pow(1 + monthly_rate, -tenure)) / monthly_rate


def solve_true_apr(
    principal: int,
    emi: int,
    tenure: int,
    deductions: int = 0,
    *,
    max_iterations: int = 200,
) -> AprResult:
    """Solve NetDisbursal = Σ EMI/(1+r)^t by bisection; APR = r × 12 × 100.

    Returns a typed error instead of NaN for invalid or non-convergent inputs.
    """
    if principal <= 0:
        return AprResult(False, error_code="principal_invalid", message="Enter a loan amount greater than zero.")
    if emi <= 0:
        return AprResult(False, error_code="emi_invalid", message="Enter a monthly EMI greater than zero.")
    if tenure <= 0:
        return AprResult(False, error_code="tenure_invalid", message="Enter a tenure greater than zero months.")
    if deductions < 0:
        return AprResult(False, error_code="deductions_invalid", message="Upfront deductions cannot be negative.")
    if deductions >= principal:
        return AprResult(
            False,
            error_code="deductions_exceed_principal",
            message="Upfront deductions must be less than the loan amount.",
        )

    net_cash = principal - deductions
    total_payback = emi * tenure
    if total_payback < net_cash - 0.01:
        return AprResult(
            False,
            error_code="payback_below_principal",
            message="Total repayments are below the cash you receive. Check the EMI or tenure.",
        )
    if abs(total_payback - net_cash) <= 0.01:
        return AprResult(True, apr=0.0)

    def objective(monthly_rate: float) -> float:
        return emi * present_value_factor(monthly_rate, tenure) - net_cash

    low, high = 0.0, 1.0
    while objective(high) > 0 and high < 1e6:
        high *= 2
    if objective(high) > 0:
        return AprResult(False, error_code="solver_non_convergence", message="Could not compute an APR from these figures.")

    converged = False
    mid = 0.0
    for _ in range(max_iterations):
        mid = (low + high) / 2
        value = objective(mid)
        if abs(value) <= 1e-9 * max(1, net_cash) or high - low <= 1e-14:
            converged = True
            break
        if value > 0:
            low = mid
        else:
            high = mid

    if not converged:
        return AprResult(False, error_code="solver_non_convergence", message="Could not compute an APR from these figures.")
    apr = mid * 12 * 100
    if not math.isfinite(apr) or apr < 0:
        return AprResult(False, error_code="solver_non_convergence", message="Could not compute an APR from these figures.")
    return AprResult(True, apr=apr)


def effective_annual_yield(apr_percent: float | None) -> float | None:
    """Compounded annual yield of the monthly IRR.

    RBI KFS Annex B defines APR as the monthly IRR x 12 (a nominal
    annualisation). This helper exposes the separately compounded figure so
    the UI never presents the nominal number as an effective yield.
    """
    if apr_percent is None or not math.isfinite(apr_percent) or apr_percent < 0:
        return None
    monthly_rate = apr_percent / 100 / 12
    return (math.pow(1 + monthly_rate, 12) - 1) * 100


def reconcile_stated_apr(
    stated_apr: float | None,
    principal: int,
    emi: int,
    tenure: int,
    deductions: int = 0,
    *,
    tolerance_points: float = APR_RECONCILIATION_TOLERANCE_POINTS,
) -> AprReconciliation:
    """Compare a disclosed rate with the APR implied by the actual cash flows.

    Tolerance is 0.25 percentage points. That is wide enough for the usual
    one-decimal rounding of a KFS rate and for whole-rupee EMI rounding, but
    far narrower than the gap a flat-rate quote produces. No legal conclusion
    is drawn: a difference is a prompt to verify the rate basis.
    """
    solved = solve_true_apr(principal, emi, tenure, deductions)
    computed = solved.apr if solved.ok else None
    if stated_apr is None or computed is None:
        return AprReconciliation(
            "cannot_compare",
            stated_apr,
            computed,
            None,
            tolerance_points,
            "A stated rate and a computable APR are both needed before the two can be compared.",
        )
    if deductions > 0:
        return AprReconciliation(
            "cannot_compare",
            stated_apr,
            computed,
            None,
            tolerance_points,
            f"The computed APR includes ₹{deductions:,} of upfront deductions, so it is not on the same "
            "cash-flow basis as the stated rate. Compare the KFS APR, not the headline rate.",
        )
    difference = computed - stated_apr
    if abs(difference) <= tolerance_points:
        return AprReconciliation(
            "matches",
            stated_apr,
            computed,
            difference,
            tolerance_points,
            f"The stated rate and the APR from the actual EMI cash flows agree within "
            f"{tolerance_points:.2f} percentage points.",
        )
    return AprReconciliation(
        "differs",
        stated_apr,
        computed,
        difference,
        tolerance_points,
        f"The stated rate is {stated_apr:.2f}% but the actual EMI cash flows imply {computed:.2f}% — "
        f"a difference of {abs(difference):.2f} percentage points. Verify the rate basis and fee treatment.",
    )


def detect_flat_rate(
    stated_apr: float | None,
    principal: int,
    emi: int,
    tenure: int,
    deductions: int = 0,
) -> FlatRatePattern:
    """Detect a flat-rate quote from the actual EMI cash flows.

    A flat-rate loan charges interest on the original principal for the whole
    tenure, so total interest is close to ``principal × rate × tenure/12``.
    A reducing-balance loan charges materially less. Detection is arithmetic,
    not a legal finding; the equivalent reducing-balance APR is the IRR of the
    actual cash flows.
    """
    if stated_apr is None or stated_apr <= 0 or principal <= 0 or emi <= 0 or tenure < 2:
        return FlatRatePattern(
            False,
            stated_apr,
            None,
            None,
            None,
            "Not enough rate and repayment data to test for a flat-rate quote.",
        )
    flat_interest = round_half_up(principal * (stated_apr / 100) * (tenure / 12))
    actual_interest = emi * tenure - principal
    if actual_interest <= 0:
        return FlatRatePattern(
            False,
            stated_apr,
            flat_interest,
            actual_interest,
            None,
            "The repayments do not include positive interest, so a flat-rate pattern cannot be tested.",
        )
    # Whole-rupee EMI rounding can shift total interest by a few rupees per
    # instalment, so allow one rupee per month on top of the 0.1% band.
    tolerance = max(1, round_half_up(0.001 * max(flat_interest, actual_interest)), tenure)
    detected = abs(flat_interest - actual_interest) <= tolerance
    solved = solve_true_apr(principal, emi, tenure, deductions)
    equivalent = solved.apr if solved.ok else None
    if not detected:
        return FlatRatePattern(
            False,
            stated_apr,
            flat_interest,
            actual_interest,
            equivalent,
            "The total interest does not match flat-rate arithmetic.",
        )
    return FlatRatePattern(
        True,
        stated_apr,
        flat_interest,
        actual_interest,
        equivalent,
        f"The total interest (₹{actual_interest:,}) matches a flat-rate quote at {stated_apr:.2f}% "
        f"(₹{flat_interest:,}). The equivalent reducing-balance APR from the actual cash flows is "
        f"{equivalent:.2f}%." if equivalent is not None else
        f"The total interest (₹{actual_interest:,}) matches a flat-rate quote at {stated_apr:.2f}%.",
    )


def emi_for_rate(principal: int, annual_percent: float, months: int) -> int | None:
    """EMI at a nominal annual rate; 0% amortises evenly. Whole-rupee output."""
    if principal <= 0 or months <= 0 or not math.isfinite(annual_percent) or annual_percent < 0:
        return None
    monthly_rate = annual_percent / 100 / 12
    # Below 1e-12 the annuity denominator underflows to zero; the 0% limit is
    # the correct deterministic answer and matches the TypeScript engine.
    if monthly_rate < 1e-12:
        emi = principal / months
    else:
        emi = (principal * monthly_rate) / (1 - math.pow(1 + monthly_rate, -months))
    return round_half_up(emi) if math.isfinite(emi) else None


def calculate_loan(
    principal: int,
    emi: int,
    tenure: int,
    deductions: int = 0,
    foreclosure_penalty: int = 0,
) -> LoanResult:
    """The single loan calculation entry point used by every screen."""
    net_cash = max(0, principal - deductions)
    total_payback = emi * tenure
    interest_and_fees = max(0, total_payback - net_cash)
    solved = solve_true_apr(principal, emi, tenure, deductions)
    return LoanResult(
        principal=principal,
        deductions=deductions,
        net_cash=net_cash,
        total_payback=total_payback,
        total_interest_and_fees=interest_and_fees,
        true_apr=solved.apr if solved.ok else None,
        effective_annual_yield=effective_annual_yield(solved.apr if solved.ok else None),
        apr_error=solved.error_code,
        tenure=tenure,
        emi=emi,
        foreclosure_penalty=foreclosure_penalty,
    )


def cost_per_hundred(result: LoanResult) -> float | None:
    if result.net_cash <= 0:
        return None
    return (result.total_interest_and_fees / result.net_cash) * 100


def format_apr(apr: float | None) -> str:
    return "—" if apr is None else f"{format_percent_1(apr)}%"
