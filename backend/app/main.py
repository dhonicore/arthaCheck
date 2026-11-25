from dataclasses import asdict
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.schemas.finance import (
    FinanceComputeRequest,
    FinanceComputeResponse,
    LoanResultSchema,
    SchemeComparisonRowSchema,
    SurvivalResultSchema,
    ExtractionResponse,
)
from app.schemas.health import HealthResponse
from app.services.loan_math import calculate_loan
from app.services.scheme_math import SchemeComparisonInput, compare_schemes
from app.services.survival_math import SurvivalInputs, calculate_survival


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description="ArthaCheck V2 — borrower-first loan audit and cashflow survival simulator.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", response_model=HealthResponse, tags=["system"])
    @app.get(f"{settings.api_prefix}/health", response_model=HealthResponse, tags=["system"])
    def health() -> HealthResponse:
        return HealthResponse(time=datetime.now(timezone.utc))

    @app.post(
        f"{settings.api_prefix}/finance/compute",
        response_model=FinanceComputeResponse,
        tags=["finance"],
    )
    def compute_finance(payload: FinanceComputeRequest) -> FinanceComputeResponse:
        """All figures come from pure services; this route performs no arithmetic."""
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
                    )
                )
            ]

        return FinanceComputeResponse(
            loan=LoanResultSchema(**asdict(loan)),
            survival=SurvivalResultSchema(**asdict(survival)),
            schemes=schemes,
        )

    @app.get(f"{settings.api_prefix}/finance/extraction-schema", tags=["finance"])
    def extraction_schema() -> dict:
        """Publish the strict schema with high/verify confidence flags for M8."""
        return ExtractionResponse.model_json_schema(mode="serialization")

    return app


app = create_app()
