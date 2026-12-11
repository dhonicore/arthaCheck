"""Single finance computation entry point shared by the audit and finance routes."""

from __future__ import annotations

from dataclasses import asdict

from app.schemas.finance import (
    FinanceComputeRequest,
    FinanceComputeResponse,
    LoanResultSchema,
    SchemeComparisonRowSchema,
    SurvivalResultSchema,
)
from app.services.loan_math import calculate_loan
from app.services.scheme_math import SchemeComparisonInput, compare_schemes
from app.services.survival_math import SurvivalInputs, calculate_survival


def compute_finance(payload: FinanceComputeRequest) -> FinanceComputeResponse:
    loan = calculate_loan(
        principal=payload.loan.principal,
        emi=payload.loan.emi,
        tenure=payload.loan.tenure,
        deductions=payload.loan.deductions,
        foreclosure_penalty=payload.loan.foreclosure_penalty,
    )
    survival = calculate_survival(
        SurvivalInputs(
            salary=payload.survival.salary,
            expenses=payload.survival.expenses,
            existing_emis=payload.survival.existing_emis,
            new_emi=payload.survival.new_emi,
            planned_savings=payload.survival.planned_savings,
            include_planned_savings=payload.survival.include_planned_savings,
            income_change_percent=payload.survival.income_change_percent,
            unexpected_expense=payload.survival.unexpected_expense,
            shock_mode=payload.survival.shock_mode,
            real_world_buffer_percent=payload.survival.real_world_buffer_percent,
        )
    )
    schemes = None
    if payload.scheme is not None:
        schemes = [
            SchemeComparisonRowSchema(**asdict(row))
            for row in compare_schemes(
                SchemeComparisonInput(
                    principal=payload.scheme.principal,
                    tenure=payload.scheme.tenure,
                    apr=payload.scheme.apr,
                    purpose=payload.scheme.purpose,
                    new_activity=payload.scheme.new_activity,
                    has_official_document=payload.scheme.has_official_document,
                    annual_income=payload.scheme.annual_income,
                    area=payload.scheme.area,
                )
            )
        ]
    return FinanceComputeResponse(
        loan=LoanResultSchema(**asdict(loan)),
        survival=SurvivalResultSchema(**asdict(survival)),
        schemes=schemes,
    )
