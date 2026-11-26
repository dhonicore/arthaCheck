"""M9 Pydantic schemas for anonymized data.

No field here accepts document text, file bytes or personal identifiers.
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import Field, StrictInt, StrictStr

from app.schemas.finance import StrictModel

PrincipalBucket = Literal["lt_1l", "1l_5l", "5l_10l", "gt_10l"]
EmiBucket = Literal["lt_5k", "5k_10k", "10k_25k", "gt_25k"]
TenureBucket = Literal["lt_12", "12_24", "25_60", "gt_60"]
AprBand = Literal["lt_12", "12_18", "18_25", "gt_25"]
FoirBand = Literal["safe", "caution", "danger", "unknown"]
SurplusBand = Literal["positive", "negative", "shock_negative"]


class BenchmarkInput(StrictModel):
    principal_bucket: PrincipalBucket
    emi_bucket: EmiBucket
    tenure_bucket: TenureBucket
    apr_band: AprBand
    foir_band: FoirBand
    surplus_band: SurplusBand


class BenchmarkRecord(BenchmarkInput):
    id: StrictStr
    created_at: datetime


class SchemeRule(StrictModel):
    id: Literal["pm_mudra", "pmegp", "pm_svanidhi", "pmay_u2"]
    name: StrictStr
    purpose: Literal["business", "vending", "home"]
    benefit_kind: Literal["none", "rate_subsidy", "principal_subsidy"]
    benefit_value: float = Field(ge=0)
    comparison_cap: StrictInt = Field(gt=0)
    official_url: StrictStr
    source_checked_on: StrictStr
    display_note: StrictStr


class SnapshotInput(StrictModel):
    """Only the sanitized merged audit JSON is accepted."""

    schema_version: StrictStr
    payload: dict[str, object]
    ttl_minutes: StrictInt = Field(default=60, ge=1, le=1440)


class SnapshotRecord(StrictModel):
    id: StrictStr
    expires_at: datetime
    created_at: datetime


class DataStatus(StrictModel):
    supabase_configured: bool
    tables: list[StrictStr]
    raw_uploads_stored: bool = False
    note: StrictStr
