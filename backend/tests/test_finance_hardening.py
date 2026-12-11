"""P1/P2 finance hardening: APR conventions, reconciliation, flat rates, FOIR, savings."""

from __future__ import annotations

import pytest

from app.services.loan_math import (
    APR_RECONCILIATION_TOLERANCE_POINTS,
    calculate_loan,
    detect_flat_rate,
    effective_annual_yield,
    reconcile_stated_apr,
    solve_true_apr,
)
from app.services.survival_math import SurvivalInputs, calculate_survival, months_to_save


def test_rbi_annex_b_nominal_apr_and_compounded_yield() -> None:
    solved = solve_true_apr(20_000, 969.73, 24, 400)
    assert solved.ok is True
    assert solved.apr == pytest.approx(17.07, abs=0.005)
    assert effective_annual_yield(solved.apr) == pytest.approx(18.47, abs=0.01)
    assert effective_annual_yield(solved.apr) > solved.apr


def test_reconciliation_tolerance_is_justified_and_fee_aware() -> None:
    assert APR_RECONCILIATION_TOLERANCE_POINTS == 0.25
    match = reconcile_stated_apr(15, 20_000, 970, 24, 0)
    assert match.status == "matches"
    assert match.difference_points is not None and abs(match.difference_points) < 0.25

    fee_inclusive = reconcile_stated_apr(15, 20_000, 970, 24, 400)
    assert fee_inclusive.status == "cannot_compare"
    assert "upfront deductions" in fee_inclusive.detail

    mismatch = reconcile_stated_apr(12, 20_000, 970, 24, 0)
    assert mismatch.status == "differs"
    assert mismatch.difference_points is not None and mismatch.difference_points > 0.25


def test_flat_rate_quote_is_detected_and_mapped_to_reducing_balance_apr() -> None:
    flat = detect_flat_rate(15, 20_000, 1_083, 24, 0)
    assert flat.detected is True
    assert flat.flat_interest == 6_000
    assert flat.actual_interest == 5_992
    assert flat.equivalent_reducing_apr is not None
    assert flat.equivalent_reducing_apr > 25

    reducing = detect_flat_rate(15, 20_000, 970, 24, 0)
    assert reducing.detected is False


def test_foir_is_null_at_zero_income_and_never_zero() -> None:
    result = calculate_survival(
        SurvivalInputs(salary=0, expenses=24_000, existing_emis=3_000, new_emi=5_000)
    )
    assert result.income_missing is True
    assert result.foir is None
    assert result.foir_zone == "danger"
    assert "income missing" in result.foir_status_label


def test_affordability_amount_is_defined_before_savings_and_shocks() -> None:
    result = calculate_survival(
        SurvivalInputs(
            salary=40_000,
            expenses=24_000,
            existing_emis=3_000,
            new_emi=5_000,
            planned_savings=4_000,
            include_planned_savings=True,
            unexpected_expense=1_000,
        )
    )
    assert result.affordability_amount == 8_000
    assert result.planned_surplus == 3_000
    assert result.real_world_surplus == 3_000 - result.upi_leakage


def test_editable_real_world_buffer_changes_only_the_usual_month() -> None:
    base = calculate_survival(
        SurvivalInputs(salary=40_000, expenses=24_000, existing_emis=3_000, new_emi=5_000)
    )
    low = calculate_survival(
        SurvivalInputs(
            salary=40_000,
            expenses=24_000,
            existing_emis=3_000,
            new_emi=5_000,
            real_world_buffer_percent=0,
        )
    )
    high = calculate_survival(
        SurvivalInputs(
            salary=40_000,
            expenses=24_000,
            existing_emis=3_000,
            new_emi=5_000,
            real_world_buffer_percent=30,
        )
    )
    assert base.real_world_buffer_percent == 15
    assert low.upi_leakage == 0
    assert high.upi_leakage == 7_200
    assert base.planned_surplus == low.planned_surplus == high.planned_surplus
    assert base.real_world_surplus > high.real_world_surplus


def test_save_instead_uses_an_explicit_target_not_the_principal() -> None:
    assert months_to_save(94_800, 5_000) == 19
    assert months_to_save(100_000, 5_000) == 20
    assert months_to_save(None, 5_000) is None
    assert months_to_save(94_800, 0) is None


def test_effective_yield_is_null_when_apr_is_unknown() -> None:
    assert effective_annual_yield(None) is None
    assert calculate_loan(100_000, 5_000, 24, 5_200).effective_annual_yield is not None
