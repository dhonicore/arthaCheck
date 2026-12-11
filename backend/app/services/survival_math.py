"""FOIR and three-state household cashflow survival (product §5, UI §4)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from app.services.rounding import (
    PAY_DROP_SHOCK_RATE,
    UPI_LEAKAGE_RATE,
    clamp_non_negative,
    clamp_range,
    format_percent_1,
    round_half_up,
)

FoirZone = Literal["safe", "caution", "danger"]
ShockMode = Literal["emergency_5000", "pay_drop_10"]

DEFAULT_SHOCK_EMERGENCY = 5_000
DEFAULT_PLANNED_SAVINGS = 4_000
DEFAULT_REAL_WORLD_BUFFER_PERCENT = 15
SAVINGS_MICRO_NOTE = "Kept separate because you can pause savings in an emergency, but you cannot pause an EMI."
SHOCK_CIBIL_WARNING = (
    "This is a simulated shortfall, not a missed payment. If it happened in a real month, "
    "your EMI could bounce and your CIBIL score could be affected."
)
SHOCK_BUFFER_NOTE = (
    "This simulation still has a buffer in the shock month. A larger real-world expense "
    "could still put your EMI at risk."
)


@dataclass(frozen=True)
class SurvivalInputs:
    salary: int
    expenses: int
    existing_emis: int
    new_emi: int
    planned_savings: int = DEFAULT_PLANNED_SAVINGS
    include_planned_savings: bool = False
    income_change_percent: int = 0
    unexpected_expense: int = 0
    shock_mode: ShockMode = "emergency_5000"
    real_world_buffer_percent: int = DEFAULT_REAL_WORLD_BUFFER_PERCENT


@dataclass(frozen=True)
class SurvivalResult:
    base_salary: int
    effective_salary: int
    salary_delta: int
    expenses: int
    existing_emis: int
    new_emi: int
    total_emis: int
    planned_savings: int
    savings_applied: int
    include_planned_savings: bool
    upi_leakage: int
    real_world_buffer_percent: int
    unexpected_expense: int
    shock_mode: ShockMode
    shock_buffer: int
    income_missing: bool
    foir: float | None
    foir_zone: FoirZone
    foir_status_label: str
    affordability_amount: int
    planned_surplus: int
    real_world_surplus: int
    shock_surplus: int
    has_negative_surplus: bool
    shock_bounce_risk: bool
    shock_warning: str


def classify_foir_zone(foir: float | None) -> FoirZone:
    if foir is None:
        return "danger"
    if foir < 40:
        return "safe"
    if foir <= 50:
        return "caution"
    return "danger"


def format_foir_status_label(foir: float | None, zone: FoirZone | None = None) -> str:
    if foir is None:
        return "Danger Zone (income missing — High EMI Bounce Risk)"
    pct = format_percent_1(foir)
    resolved = zone or classify_foir_zone(foir)
    if resolved == "safe":
        return f"Safe Zone ({pct}% of take-home pay)"
    if resolved == "caution":
        return f"Tight Buffer ({pct}% of take-home pay)"
    return f"Danger Zone ({pct}% of take-home pay — High EMI Bounce Risk)"


def calculate_survival(raw: SurvivalInputs) -> SurvivalResult:
    """Deterministic 3-state surplus. Savings never enter EMIs or FOIR."""
    base_salary = clamp_non_negative(raw.salary)
    expenses = clamp_non_negative(raw.expenses)
    existing_emis = clamp_non_negative(raw.existing_emis)
    new_emi = clamp_non_negative(raw.new_emi)
    planned_savings = clamp_non_negative(raw.planned_savings)
    income_change_percent = clamp_range(raw.income_change_percent, -20, 20)
    unexpected_expense = clamp_range(raw.unexpected_expense, 0, 15_000)
    real_world_buffer_percent = clamp_range(raw.real_world_buffer_percent, 0, 50)

    effective_salary = max(0, round_half_up(base_salary * (1 + income_change_percent / 100)))
    salary_delta = effective_salary - base_salary
    total_emis = existing_emis + new_emi
    savings_applied = planned_savings if raw.include_planned_savings else 0

    # Zero income makes FOIR undefined, not 100%: neutral dash + danger label.
    income_missing = effective_salary <= 0
    foir = None if income_missing else (total_emis / effective_salary) * 100
    foir_zone: FoirZone = "danger" if income_missing else classify_foir_zone(foir)
    foir_status_label = (
        "Danger Zone (income missing — High EMI Bounce Risk)"
        if income_missing
        else format_foir_status_label(foir, foir_zone)
    )

    # The usual-month buffer is a displayed, editable assumption, not a hidden
    # constant. 15% remains the default; the user can change it from 0-50%.
    upi_leakage = round_half_up((real_world_buffer_percent / 100) * expenses)
    shock_buffer = (
        round_half_up(PAY_DROP_SHOCK_RATE * base_salary)
        if raw.shock_mode == "pay_drop_10"
        else DEFAULT_SHOCK_EMERGENCY
    )

    # Affordability amount = take-home pay left after living bills and every
    # EMI, before optional savings or simulated shocks. Savings never enter EMIs
    # or FOIR; planned surplus is this amount minus whatever the user opts into.
    affordability_amount = effective_salary - expenses - total_emis
    planned_surplus = affordability_amount - savings_applied - unexpected_expense
    real_world_surplus = planned_surplus - upi_leakage
    shock_surplus = real_world_surplus - shock_buffer
    shock_warning = SHOCK_CIBIL_WARNING if shock_surplus < 0 else SHOCK_BUFFER_NOTE

    return SurvivalResult(
        base_salary=base_salary,
        effective_salary=effective_salary,
        salary_delta=salary_delta,
        expenses=expenses,
        existing_emis=existing_emis,
        new_emi=new_emi,
        total_emis=total_emis,
        planned_savings=planned_savings,
        savings_applied=savings_applied,
        include_planned_savings=raw.include_planned_savings,
        upi_leakage=upi_leakage,
        real_world_buffer_percent=real_world_buffer_percent,
        unexpected_expense=unexpected_expense,
        shock_mode=raw.shock_mode,
        shock_buffer=shock_buffer,
        income_missing=income_missing,
        foir=foir,
        foir_zone=foir_zone,
        foir_status_label=foir_status_label,
        affordability_amount=affordability_amount,
        planned_surplus=planned_surplus,
        real_world_surplus=real_world_surplus,
        shock_surplus=shock_surplus,
        has_negative_surplus=planned_surplus < 0 or real_world_surplus < 0 or shock_surplus < 0,
        shock_bounce_risk=shock_surplus < 0,
        shock_warning=shock_warning,
    )


def months_to_save(target: int | None, monthly_saving: int) -> int | None:
    """Months to reach an explicit savings target.

    The target is supplied by the caller; the UI passes net disbursal as a
    labelled proxy. This function never infers a target from the EMI.
    """
    if target is None or target <= 0 or monthly_saving <= 0:
        return None
    return max(1, math_ceil_div(target, monthly_saving))


def math_ceil_div(numerator: int, denominator: int) -> int:
    return -(-numerator // denominator)


def did_cross_positive_to_negative(previous: SurvivalResult, next_result: SurvivalResult) -> bool:
    return (
        (previous.planned_surplus >= 0 and next_result.planned_surplus < 0)
        or (previous.real_world_surplus >= 0 and next_result.real_world_surplus < 0)
        or (previous.shock_surplus >= 0 and next_result.shock_surplus < 0)
    )
