"""Strict Pydantic schemas with field-level extraction confidence.

No schema here performs arithmetic: they only validate shape, units and
confidence flags. All arithmetic lives in app/services/*.py.
"""

from __future__ import annotations

import math
from enum import Enum
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictFloat,
    StrictInt,
    StrictStr,
    computed_field,
    field_validator,
    model_validator,
)

SCHEMA_VERSION = "m7-finance-1.0"


class ConfidenceLevel(str, Enum):
    HIGH = "high"
    VERIFY = "verify"


# Literal values keep strict JSON validation while accepting plain strings from
# the client. ConfidenceLevel stays an Enum because extraction code uses it
# directly and its JSON schema publishes the allowed high/verify values.
FoirZoneValue = Literal["safe", "caution", "danger"]
ShockModeValue = Literal["emergency_5000", "pay_drop_10"]
SchemeIdValue = Literal["pm_mudra", "pmegp", "pm_svanidhi", "pmay_u2"]
LoanPurposeValue = Literal["business", "vending", "home", "personal"]
YesNoValue = Literal["yes", "no"]
SchemeStatusValue = Literal["worth_checking", "check_conditions", "not_for_this_purpose"]
SchemeAreaValue = Literal["urban", "rural", "not_sure"]


PositiveInt = Annotated[StrictInt, Field(gt=0)]
NonNegativeInt = Annotated[StrictInt, Field(ge=0)]
RateFloat = Annotated[StrictFloat, Field(ge=0)]


def _finite(value: float) -> float:
    if not math.isfinite(value):
        raise ValueError("Rate must be a finite number")
    return value


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


T = TypeVar("T")


class ExtractedField(StrictModel, Generic[T]):
    """One extracted value with its own confidence and provenance."""

    value: T | None = None
    confidence: ConfidenceLevel
    source_field: StrictStr | None = None

    @computed_field
    @property
    def requires_confirmation(self) -> bool:
        return self.confidence == ConfidenceLevel.VERIFY

    @model_validator(mode="after")
    def unknown_values_are_verify(self) -> "ExtractedField[T]":
        if self.value is None and self.confidence != ConfidenceLevel.VERIFY:
            raise ValueError("A missing field cannot be marked high confidence")
        if isinstance(self.value, (int, float)) and not isinstance(self.value, bool) and self.value < 0:
            raise ValueError("Extracted money and rates cannot be negative")
        return self


class ExtractionResponse(StrictModel):
    """Schema consumed by the amber `Tap to verify` gate in Screen 1."""

    principal: ExtractedField[StrictInt]
    emi: ExtractedField[StrictInt]
    tenure: ExtractedField[StrictInt]
    processing_fee: ExtractedField[StrictInt] = ExtractedField(value=0, confidence=ConfidenceLevel.HIGH)
    bundled_insurance: ExtractedField[StrictInt] = ExtractedField(value=0, confidence=ConfidenceLevel.HIGH)
    stamp_duty: ExtractedField[StrictInt] = ExtractedField(value=0, confidence=ConfidenceLevel.HIGH)
    other_charges: ExtractedField[StrictInt] = ExtractedField(value=0, confidence=ConfidenceLevel.HIGH)
    advertised_rate: ExtractedField[RateFloat] = ExtractedField(value=None, confidence=ConfidenceLevel.VERIFY)

    @field_validator("advertised_rate")
    @classmethod
    def advertised_rate_finite(cls, value: ExtractedField[float]) -> ExtractedField[float]:
        if value.value is not None:
            _finite(value.value)
        return value

    @computed_field
    @property
    def gated_fields(self) -> list[str]:
        return [
            name
            for name in ("principal", "emi", "tenure")
            if getattr(self, name).requires_confirmation or getattr(self, name).value is None
        ]

    @computed_field
    @property
    def math_ready(self) -> bool:
        return not self.gated_fields


class LoanInput(StrictModel):
    principal: PositiveInt
    emi: PositiveInt
    tenure: PositiveInt
    deductions: NonNegativeInt = 0
    foreclosure_penalty: NonNegativeInt = 0

    @model_validator(mode="after")
    def deductions_below_principal(self) -> "LoanInput":
        if self.deductions >= self.principal:
            raise ValueError("Upfront deductions must be less than the loan amount")
        return self


class SurvivalInput(StrictModel):
    salary: NonNegativeInt
    expenses: NonNegativeInt
    existing_emis: NonNegativeInt
    new_emi: NonNegativeInt
    planned_savings: NonNegativeInt = 4_000
    include_planned_savings: StrictBool = False
    income_change_percent: Annotated[StrictInt, Field(ge=-20, le=20)] = 0
    unexpected_expense: Annotated[StrictInt, Field(ge=0, le=15_000)] = 0
    shock_mode: ShockModeValue = "emergency_5000"
    real_world_buffer_percent: Annotated[StrictInt, Field(ge=0, le=50)] = 15


class SchemeInput(StrictModel):
    principal: NonNegativeInt | None = None
    tenure: PositiveInt | None = None
    apr: RateFloat | None = None
    purpose: LoanPurposeValue
    new_activity: YesNoValue = "yes"
    has_official_document: YesNoValue = "yes"
    annual_income: NonNegativeInt | None = None
    area: SchemeAreaValue = "not_sure"

    @field_validator("apr")
    @classmethod
    def apr_finite(cls, value: float | None) -> float | None:
        return None if value is None else _finite(value)


class FinanceComputeRequest(StrictModel):
    loan: LoanInput
    survival: SurvivalInput
    scheme: SchemeInput | None = None


class LoanResultSchema(StrictModel):
    principal: NonNegativeInt
    deductions: NonNegativeInt
    net_cash: NonNegativeInt
    total_payback: NonNegativeInt
    total_interest_and_fees: NonNegativeInt
    true_apr: StrictFloat | None
    effective_annual_yield: StrictFloat | None
    apr_error: StrictStr | None
    tenure: NonNegativeInt
    emi: NonNegativeInt
    foreclosure_penalty: NonNegativeInt = 0


class SurvivalResultSchema(StrictModel):
    base_salary: NonNegativeInt
    effective_salary: NonNegativeInt
    salary_delta: StrictInt
    expenses: NonNegativeInt
    existing_emis: NonNegativeInt
    new_emi: NonNegativeInt
    total_emis: NonNegativeInt
    planned_savings: NonNegativeInt
    savings_applied: NonNegativeInt
    include_planned_savings: StrictBool
    upi_leakage: NonNegativeInt
    real_world_buffer_percent: NonNegativeInt
    unexpected_expense: NonNegativeInt
    shock_mode: ShockModeValue
    shock_buffer: NonNegativeInt
    income_missing: StrictBool
    foir: RateFloat | None
    foir_zone: FoirZoneValue
    foir_status_label: StrictStr
    affordability_amount: StrictInt
    planned_surplus: StrictInt
    real_world_surplus: StrictInt
    shock_surplus: StrictInt
    has_negative_surplus: StrictBool
    shock_bounce_risk: StrictBool
    shock_warning: StrictStr


class SchemeComparisonRowSchema(StrictModel):
    scheme_id: SchemeIdValue
    status: SchemeStatusValue
    status_label: StrictStr
    reason: StrictStr
    reference_emi: NonNegativeInt | None
    monthly_saving: NonNegativeInt | None
    assumption: StrictStr | None


class FinanceComputeResponse(StrictModel):
    schema_version: StrictStr = SCHEMA_VERSION
    deterministic: StrictBool = True
    loan: LoanResultSchema
    survival: SurvivalResultSchema
    schemes: list[SchemeComparisonRowSchema] | None = None
