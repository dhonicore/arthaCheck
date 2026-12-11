"""FastAPI <-> Next.js contract tests for the merged audit response."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app

@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    # Keep contract tests deterministic: never use a locally configured key.
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    return TestClient(create_app())

TEXT = (
    "Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenure: 24 months. "
    "Processing fee: Rs.5,200. Insurance: Optional credit-life insurance of Rs.4,800. "
    "Validity: 2 working days."
)


def test_audit_endpoint_returns_one_merged_response_without_ai_key(client: TestClient) -> None:
    response = client.post(
        "/api/audit",
        json={
            "source_label": "Pasted offer",
            "source_type": "pasted_text",
            "text": f"PAN: ABCDE1234F {TEXT}",
            "client_scrub_categories": ["PAN"],
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["ai_status"] == "semantic_unavailable"
    assert body["math_ready"] is False
    assert body["finance"] is None
    assert "PAN" in body["pii_scrub"]["categories"]
    assert body["raw_upload_deleted"] is True
    assert len(body["deterministic_checks"]) >= 3
    quote_check = next(check for check in body["deterministic_checks"] if check["id"] == "quote_validity")
    assert quote_check["status"] == "confirmed"
    assert all(flag["clause_quote"] and flag["rupee_impact_label"] for flag in body["flags"])


def test_confirmation_releases_python_computed_finance(client: TestClient) -> None:
    audit = client.post(
        "/api/audit",
        json={"source_label": "Pasted offer", "source_type": "pasted_text", "text": TEXT},
    ).json()
    confirmed = {
        "principal": 100_000,
        "emi": 5_000,
        "tenure": 24,
        "deductions": 5_200,
        "processing_fee": 5_200,
        "bundled_insurance": 4_800,
        "stamp_duty": 0,
        "other_charges": 0,
        "advertised_rate": 18.16,
    }
    fields = {
        name: {"value": value, "confidence": "high", "source": audit["fields"][name]["source"]}
        for name, value in confirmed.items()
    }
    response = client.post(
        "/api/audit/confirm",
        json={"previous": audit, "fields": fields},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["math_ready"] is True
    assert body["needs_verification"] == []
    assert body["finance"] is not None
    assert body["finance"]["loan"]["net_cash"] == 94_800
    assert body["finance"]["loan"]["total_payback"] == 120_000
    assert body["finance"]["loan"]["true_apr"] > 20
    assert body["finance"]["survival"]["new_emi"] == 5_000


def test_invalid_payloads_and_bad_base64_are_rejected_calmly(client: TestClient) -> None:
    assert client.post("/api/audit", json={"source_label": "x"}).status_code == 422
    assert client.post(
        "/api/audit",
        json={
            "source_label": "Pasted offer",
            "source_type": "pasted_text",
            "text": TEXT,
            "redacted_image_base64": "not-base64!!",
            "image_mime_type": "image/png",
        },
    ).status_code == 400
    assert client.post(
        "/api/audit",
        json={
            "source_label": "Pasted offer",
            "source_type": "redacted_image",
            "text": TEXT,
            "redacted_image_base64": "aGVsbG8=",
            "image_mime_type": "image/png",
            "pdf_base64": "not-base64!!",
        },
    ).status_code == 400


def test_health_and_finance_routes_still_work_after_m8(client: TestClient) -> None:
    assert client.get("/api/health").json()["status"] == "ok"
    response = client.post(
        "/api/finance/compute",
        json={
            "loan": {"principal": 100_000, "emi": 5_000, "tenure": 24, "deductions": 5_200},
            "survival": {
                "salary": 40_000, "expenses": 24_000, "existing_emis": 3_000, "new_emi": 5_000
            },
        },
    )
    assert response.status_code == 200
    assert response.json()["loan"]["net_cash"] == 94_800
