"""Hypothesis property tests for the deterministic finance services."""

from __future__ import annotations

import math

from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

from app.services.loan_math import (
    calculate_loan,
    emi_for_rate,
    net_disbursal,
    solve_true_apr,
)
from app.services.rounding import round_half_up, round_signed_half_up
from app.services.scheme_math import SchemeComparisonInput, compare_schemes
from app.services.survival_math import SurvivalInputs, calculate_survival, months_to_save

money = st.integers(min_value=1, max_value=10_000_000)
small_money = st.integers(min_value=0, max_value=500_000)
tenure = st.integers(min_value=1, max_value=360)
rate = st.floats(min_value=0, max_value=100, allow_nan=False, allow_infinity=False, width=32)


@settings(max_examples=120, deadline=None, suppress_health_check=[HealthCheck.too_slow])
@given(principal=money, emi=money, months=tenure, deductions=small_money)
def test_loan_result_invariants(principal: int, emi: int, months: int, deductions: int) -> None:
    deductions = min(deductions, principal - 1)
    result = calculate_loan(principal, emi, months, deductions)
    assert 0 <= result.net_cash <= principal
    assert result.total_payback == emi * months
    assert result.total_interest_and_fees == max(0, result.total_payback - result.net_cash)
    assert (result.true_apr is None) == bool(result.apr_error)
    if result.true_apr is not None:
        assert math.isfinite(result.true_apr) and result.true_apr >= 0


@settings(max_examples=80, deadline=None)
@given(principal=money, emi=st.integers(min_value=100, max_value=10_000_000), months=tenure)
def test_apr_is_monotonic_in_deductions(principal: int, emi: int, months: int) -> None:
    if emi * months < principal:
        return
    first = solve_true_apr(principal, emi, months, 0)
    second = solve_true_apr(principal, emi, months, max(0, principal // 2))
    if first.ok and second.ok:
        assert first.apr is not None and second.apr is not None
        assert second.apr >= first.apr - 1e-9


@settings(max_examples=120, deadline=None)
@given(principal=money, annual_percent=rate, months=tenure)
def test_emi_monotonic_in_rate(principal: int, annual_percent: float, months: int) -> None:
    lower = emi_for_rate(principal, annual_percent, months)
    higher = emi_for_rate(principal, annual_percent + 1, months)
    assert lower is not None and higher is not None
    assert higher >= lower


@settings(max_examples=150, deadline=None)
@given(
    salary=small_money,
    expenses=small_money,
    existing=small_money,
    new_emi=small_money,
    savings=small_money,
    income_change=st.integers(min_value=-20, max_value=20),
    unexpected=st.integers(min_value=0, max_value=15_000),
)
def test_survival_ordering_and_clamps(
    salary: int,
    expenses: int,
    existing: int,
    new_emi: int,
    savings: int,
    income_change: int,
    unexpected: int,
) -> None:
    result = calculate_survival(
        SurvivalInputs(
            salary=salary,
            expenses=expenses,
            existing_emis=existing,
            new_emi=new_emi,
            planned_savings=savings,
            include_planned_savings=True,
            income_change_percent=income_change,
            unexpected_expense=unexpected,
        )
    )
    assert result.planned_surplus >= result.real_world_surplus >= result.shock_surplus
    assert result.total_emis == existing + new_emi
    assert result.savings_applied == savings
    assert -20 <= income_change <= 20 and 0 <= unexpected <= 15_000
    if result.income_missing:
        assert result.foir is None
    else:
        assert result.foir is not None and math.isfinite(result.foir) and result.foir >= 0
    assert result.foir_status_label


@settings(max_examples=100, deadline=None)
@given(target=money, emi=money)
def test_months_to_save_is_ceiling_division(target: int, emi: int) -> None:
    months = months_to_save(target, emi)
    if months is not None:
        assert months >= 1
        assert (months - 1) * emi < target <= months * emi


@settings(max_examples=60, deadline=None)
@given(apr=st.floats(min_value=0.1, max_value=80, allow_nan=False, allow_infinity=False))
def test_scheme_savings_are_non_negative_and_purpose_bounded(apr: float) -> None:
    rows = compare_schemes(
        SchemeComparisonInput(
            principal=100_000,
            tenure=24,
            apr=apr,
            purpose="business",
            new_activity="yes",
            has_official_document="yes",
        )
    )
    assert len(rows) == 4
    for row in rows:
        assert row.monthly_saving is None or row.monthly_saving >= 0
        if row.status == "not_for_this_purpose":
            assert row.monthly_saving is None
        else:
            assert row.assumption is not None and (
                "Not an offer" in row.assumption or "not an offered rate" in row.assumption
            )


@settings(max_examples=200, deadline=None)
@given(value=st.floats(min_value=-1e9, max_value=1e9, allow_nan=False, allow_infinity=False))
def test_rounding_matches_javascript_half_up(value: float) -> None:
    assert round_signed_half_up(value) == math.floor(value + 0.5)
    if value >= 0:
        assert round_half_up(value) == math.floor(value + 0.5)


@settings(max_examples=60, deadline=None)
@given(
    processing_fee=small_money,
    insurance=small_money,
    stamp=small_money,
    other=small_money,
    principal=money,
)
def test_net_disbursal_never_exceeds_principal(
    principal: int, processing_fee: int, insurance: int, stamp: int, other: int
) -> None:
    from app.services.loan_math import DeductionBreakdown

    result = net_disbursal(
        principal,
        DeductionBreakdown(processing_fee, insurance, stamp, other),
    )
    assert 0 <= result.net_cash <= principal
    assert result.total_deductions == (
        processing_fee + result.gst + insurance + stamp + other
    )
