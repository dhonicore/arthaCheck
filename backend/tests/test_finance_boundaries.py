"""Zero, invalid, extreme and convergence boundary tests (AC-M7.5)."""

from __future__ import annotations

import math

from app.services.loan_math import (
    DeductionBreakdown,
    calculate_loan,
    emi_for_rate,
    net_disbursal,
    solve_true_apr,
)
from app.services.survival_math import SurvivalInputs, calculate_survival, did_cross_positive_to_negative


def test_zero_and_invalid_loan_inputs_return_typed_errors() -> None:
    assert solve_true_apr(0, 5_000, 24).error_code == "principal_invalid"
    assert solve_true_apr(100_000, 0, 24).error_code == "emi_invalid"
    assert solve_true_apr(100_000, 5_000, 0).error_code == "tenure_invalid"
    assert solve_true_apr(100_000, 5_000, 24, -1).error_code == "deductions_invalid"
    assert solve_true_apr(100_000, 5_000, 24, 100_000).error_code == "deductions_exceed_principal"
    assert solve_true_apr(100_000, 1_000, 24).error_code == "payback_below_principal"


def test_zero_interest_and_zero_fee_converge_exactly() -> None:
    zero_interest = solve_true_apr(120_000, 5_000, 24)
    assert zero_interest.ok and zero_interest.apr == 0
    zero_fee = solve_true_apr(100_000, 5_000, 24, 0)
    assert zero_fee.ok and zero_fee.apr is not None and zero_fee.apr > 0


def test_extreme_values_stay_finite() -> None:
    huge = solve_true_apr(10**12, 10**10, 360, 10**9)
    assert huge.ok and huge.apr is not None and math.isfinite(huge.apr)
    one_month = calculate_loan(1_000_000, 1_000_000, 1, 500_000)
    assert one_month.net_cash == 500_000
    assert one_month.total_interest_and_fees == 500_000
    assert one_month.true_apr is not None and math.isfinite(one_month.true_apr)
    assert emi_for_rate(1_000_000, 0, 360) == round(1_000_000 / 360)
    assert emi_for_rate(1_000_000, 1e-38, 360) == round(1_000_000 / 360)


def test_fee_larger_than_cash_is_rejected_not_silently_clamped() -> None:
    result = net_disbursal(1_000, DeductionBreakdown(processing_fee=1_200))
    assert result.net_cash == 0  # display-safe floor
    assert solve_true_apr(1_000, 5_000, 12, 1_200).error_code == "deductions_exceed_principal"


def test_survival_slider_extremes_and_zero_income() -> None:
    base = dict(salary=40_000, expenses=24_000, existing_emis=3_000, new_emi=5_000)
    lower = calculate_survival(SurvivalInputs(**base, income_change_percent=-20, unexpected_expense=15_000))
    upper = calculate_survival(SurvivalInputs(**base, income_change_percent=20, unexpected_expense=0))
    over = calculate_survival(SurvivalInputs(**base, income_change_percent=999, unexpected_expense=999_999))
    assert lower.effective_salary == 32_000
    assert upper.effective_salary == 48_000
    assert over.effective_salary == 48_000 and over.unexpected_expense == 15_000

    zero = calculate_survival(SurvivalInputs(salary=0, expenses=10_000, existing_emis=2_000, new_emi=3_000))
    assert zero.income_missing and zero.foir is None and zero.foir_zone == "danger"
    assert "income missing" in zero.foir_status_label
    assert math.isfinite(zero.planned_surplus) and math.isfinite(zero.shock_surplus)


def test_negative_surplus_and_haptic_boundary() -> None:
    base = dict(salary=40_000, expenses=24_000, existing_emis=3_000, new_emi=5_000)
    positive = calculate_survival(SurvivalInputs(**base))
    negative = calculate_survival(SurvivalInputs(**base, unexpected_expense=15_000))
    assert positive.shock_bounce_risk and "simulated shortfall" in positive.shock_warning
    assert negative.planned_surplus < 0
    assert did_cross_positive_to_negative(positive, negative) is True
    assert did_cross_positive_to_negative(negative, negative) is False


def test_identical_inputs_are_deterministic() -> None:
    inputs = SurvivalInputs(salary=40_000, expenses=24_000, existing_emis=3_000, new_emi=5_000)
    assert calculate_survival(inputs) == calculate_survival(inputs)
    assert calculate_loan(100_000, 5_000, 24, 5_200) == calculate_loan(100_000, 5_000, 24, 5_200)
