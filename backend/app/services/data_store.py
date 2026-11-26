"""M9 data access. Supabase is optional; nothing is faked when unconfigured.

Only anonymized buckets, four curated scheme rules and sanitized session
snapshots are accepted. Raw documents never reach this layer.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from app.core.config import get_settings
from app.db.supabase import supabase_configured
from app.schemas.data import BenchmarkInput, BenchmarkRecord, DataStatus, SchemeRule, SnapshotInput, SnapshotRecord

TABLES = ["benchmark_anonymous", "scheme_rule", "session_snapshot"]

SCHEME_RULES: tuple[SchemeRule, ...] = (
    SchemeRule(
        id="pm_mudra",
        name="PM Mudra (PMMY)",
        purpose="business",
        benefit_kind="none",
        benefit_value=0,
        comparison_cap=1_000_000,
        official_url="https://www.mudra.org.in/offerings",
        source_checked_on="2026-11-25",
        display_note="Lender sets the rate; no scheme-wide saving is published.",
    ),
    SchemeRule(
        id="pmegp",
        name="PMEGP",
        purpose="business",
        benefit_kind="principal_subsidy",
        benefit_value=0.15,
        comparison_cap=2_500_000,
        official_url="https://www.kviconline.gov.in/pmegpeportal/jsp/SchemeFaqApplicant.html",
        source_checked_on="2026-11-25",
        display_note="15% urban general-category margin money; 25% rural is also published.",
    ),
    SchemeRule(
        id="pm_svanidhi",
        name="PM SVANidhi",
        purpose="vending",
        benefit_kind="rate_subsidy",
        benefit_value=7,
        comparison_cap=15_000,
        official_url="https://pmsvanidhi.mohua.gov.in/",
        source_checked_on="2026-11-25",
        display_note="7% p.a. interest subsidy on timely repayment; first tranche up to ₹15,000.",
    ),
    SchemeRule(
        id="pmay_u2",
        name="PMAY-U 2.0 (ISS)",
        purpose="home",
        benefit_kind="rate_subsidy",
        benefit_value=4,
        comparison_cap=2_500_000,
        official_url="https://pmay-urban.gov.in/uploads/guidelines/Operational-Guidelines-of-PMAY-U-2.pdf",
        source_checked_on="2026-11-25",
        display_note="4% p.a. interest subsidy on eligible housing loans up to ₹25 lakh.",
    ),
)

FORBIDDEN_PAYLOAD_KEYS = {
    "raw_upload",
    "raw_pdf",
    "pdf_base64",
    "redacted_image_base64",
    "image_bytes",
    "file",
    "files",
    "bytes",
    "ocr_spans",
    "pan",
    "aadhaar",
    "phone",
    "account",
    "account_number",
}


class DataStoreUnavailable(Exception):
    """Raised when Supabase is absent; callers report it, never invent data."""


def data_status() -> DataStatus:
    configured = supabase_configured()
    return DataStatus(
        supabase_configured=configured,
        tables=list(TABLES),
        raw_uploads_stored=False,
        note=(
            "Supabase is configured; apply backend/supabase/migrations/0001_v2_schema.sql before use."
            if configured
            else "Supabase is not configured. No benchmark, rule or snapshot rows are stored."
        ),
    )


def _client():
    if not supabase_configured():
        raise DataStoreUnavailable("supabase_not_configured")
    from app.db.supabase import get_supabase_client

    return get_supabase_client()


def scheme_rules() -> list[SchemeRule]:
    """Four hardcoded, sourced rules; available even without a database."""
    return [rule.model_copy(deep=True) for rule in SCHEME_RULES]


def _as_datetime(value: object) -> datetime:
    if isinstance(value, datetime):
        return value
    return datetime.fromisoformat(str(value))


def insert_benchmark(payload: BenchmarkInput) -> BenchmarkRecord:
    client = _client()
    result = client.table("benchmark_anonymous").insert(payload.model_dump()).execute()
    row = result.data[0]
    return BenchmarkRecord(
        id=str(row["id"]),
        created_at=_as_datetime(row["created_at"]),
        **payload.model_dump(),
    )


def is_sanitized_payload(payload: dict[str, object]) -> bool:
    """Recursively reject raw upload/file/identifier keys."""
    for key, value in payload.items():
        if key.lower() in FORBIDDEN_PAYLOAD_KEYS:
            return False
        if isinstance(value, dict) and not is_sanitized_payload(value):
            return False
        if isinstance(value, list):
            for item in value:
                if isinstance(item, dict) and not is_sanitized_payload(item):
                    return False
    return True


def create_snapshot(payload: SnapshotInput) -> SnapshotRecord:
    if not is_sanitized_payload(payload.payload):
        raise ValueError("Snapshot payload contains a raw upload or identifier field")
    client = _client()
    ttl = payload.ttl_minutes or get_settings().snapshot_ttl_minutes
    expires = datetime.now(timezone.utc) + timedelta(minutes=ttl)
    result = (
        client.table("session_snapshot")
        .insert({"payload": payload.payload, "expires_at": expires.isoformat()})
        .execute()
    )
    row = result.data[0]
    return SnapshotRecord(
        id=str(row["id"]),
        created_at=_as_datetime(row["created_at"]),
        expires_at=_as_datetime(row["expires_at"]),
    )


def delete_expired_snapshots() -> int:
    client = _client()
    result = client.rpc("delete_expired_snapshots").execute()
    return int(result.data or 0)
