"""Pydantic strictness, confidence gating and API/service parity (AC-M7.3/7.4)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import create_app
from app.schemas.finance import ConfidenceLevel, ExtractionResponse, ExtractedField
from app.services.loan_math import calculate_loan
from app.services.scheme_math import SchemeComparisonInput, compare_schemes
from app.services.survival_math import SurvivalInputs, calculate_survival

client = TestClient(create_app())
VECTORS = json.loads(
    (Path(__file__).resolve().parents[2] / "docs" / "finance-golden-vectors.json").read_text(encoding="utf-8")
)
SAMPLE = next(item for item in VECTORS["vectors"] if item["id"] == "apr-sample")["inputs"]


def _high(value: int) -> ExtractedField[int]:
    return ExtractedField(value=value, confidence=ConfidenceLevel.HIGH)


def test_extraction_response_enforces_field_confidence() -> None:
    ready = ExtractionResponse(principal=_high(100_000), emi=_high(5_000), tenure=_high(24))
    assert ready.math_ready is True
    assert ready.gated_fields == []
    assert ready.principal.requires_confirmation is False

    gated = ExtractionResponse(
        principal=_high(100_000),
        emi=ExtractedField(value=5_000, confidence=ConfidenceLevel.VERIFY),
        tenure=_high(24),
    )
    assert gated.math_ready is False
    assert gated.gated_fields == ["emi"]
    assert gated.emi.requires_confirmation is True

    with pytest.raises(ValidationError):
        ExtractedField(value=None, confidence=ConfidenceLevel.HIGH)
    with pytest.raises(ValidationError):
        ExtractedField(value=-1, confidence=ConfidenceLevel.HIGH)
    with pytest.raises(ValidationError):
        ExtractionResponse(principal=_high(100_000), emi=_high(5_000), tenure=_high(24), surprise=1)


def test_api_compute_matches_pure_services() -> None:
    payload = {
        "loan": {
            "principal": SAMPLE["principal"],
            "emi": SAMPLE["emi"],
            "tenure": SAMPLE["tenure"],
            "deductions": SAMPLE["deductions"],
        },
        "survival": {
            "salary": 40_000,
            "expenses": 24_000,
            "existing_emis": 3_000,
            "new_emi": 5_000,
            "include_planned_savings": True,
        },
        "scheme": {
            "principal": 100_000,
            "tenure": 24,
            "apr": 23.7,
            "purpose": "business",
            "new_activity": "yes",
            "has_official_document": "yes",
        },
    }
    response = client.post("/api/finance/compute", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["deterministic"] is True
    assert body["schema_version"] == "m7-finance-1.0"

    loan = calculate_loan(100_000, 5_000, 24, 5_200)
    assert body["loan"]["net_cash"] == loan.net_cash
    assert body["loan"]["total_payback"] == loan.total_payback
    assert body["loan"]["true_apr"] == pytest.approx(loan.true_apr, abs=1e-8)

    survival = calculate_survival(
        SurvivalInputs(
            salary=40_000,
            expenses=24_000,
            existing_emis=3_000,
            new_emi=5_000,
            include_planned_savings=True,
        )
    )
    assert body["survival"]["planned_surplus"] == survival.planned_surplus
    assert body["survival"]["shock_surplus"] == survival.shock_surplus
    assert body["survival"]["foir_status_label"] == survival.foir_status_label

    rows = compare_schemes(
        SchemeComparisonInput(100_000, 24, 23.7, "business", "yes", "yes")
    )
    assert len(body["schemes"]) == 4
    assert [row["monthly_saving"] for row in body["schemes"]] == [
        row.monthly_saving for row in rows
    ]


def test_api_rejects_invalid_and_coerced_inputs() -> None:
    base = {
        "loan": {"principal": 100_000, "emi": 5_000, "tenure": 24},
        "survival": {"salary": 40_000, "expenses": 24_000, "existing_emis": 3_000, "new_emi": 5_000},
    }
    coerced = {**base, "loan": {**base["loan"], "emi": "5000"}}
    assert client.post("/api/finance/compute", json=coerced).status_code == 422

    bad_deductions = {**base, "loan": {**base["loan"], "deductions": 100_000}}
    assert client.post("/api/finance/compute", json=bad_deductions).status_code == 422

    bad_slider = {**base, "survival": {**base["survival"], "unexpected_expense": 99_999}}
    assert client.post("/api/finance/compute", json=bad_slider).status_code == 422

    bad_mode = {**base, "survival": {**base["survival"], "shock_mode": "freeze"}}
    assert client.post("/api/finance/compute", json=bad_mode).status_code == 422

    extra = {**base, "surprise": 1}
    assert client.post("/api/finance/compute", json=extra).status_code == 422


def test_extraction_schema_publishes_confidence_flags() -> None:
    response = client.get("/api/finance/extraction-schema")
    assert response.status_code == 200
    schema = response.json()
    assert schema["$defs"]["ConfidenceLevel"]["enum"] == ["high", "verify"]
    assert "principal" in schema["properties"]
    assert "math_ready" in schema["properties"]
    assert "gated_fields" in schema["properties"]
    extracted_defs = [value for key, value in schema["$defs"].items() if key.startswith("ExtractedField")]
    assert extracted_defs
    assert all("requires_confirmation" in definition["properties"] for definition in extracted_defs)
