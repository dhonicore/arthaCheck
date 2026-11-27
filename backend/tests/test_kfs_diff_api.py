"""Regression coverage for the KFS Diff comparison payload boundary.

The local TS engine uses camelCase; FastAPI's StrictModel accepts only the
snake_case field names. Both shapes are asserted here so a future refactor
cannot silently reintroduce the HTTP 422 on the comparison workflow.
"""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import create_app

client = TestClient(create_app())

BASE = {
    "loan": {
        "principal": 100_000,
        "emi": 5_000,
        "tenure": 24,
        "deductions": 5_200,
        "foreclosure_penalty": 1_500,
    },
    "survival": {
        "salary": 40_000,
        "expenses": 24_000,
        "existing_emis": 0,
        "new_emi": 5_000,
    },
}


def test_kfs_diff_snake_case_payload_is_accepted_and_round_trips() -> None:
    response = client.post("/api/finance/compute", json=BASE)
    assert response.status_code == 200
    body = response.json()
    assert body["loan"]["foreclosure_penalty"] == 1_500
    assert body["loan"]["net_cash"] == 94_800
    assert body["deterministic"] is True


def test_camel_case_field_is_still_rejected_by_strict_validation() -> None:
    payload = {
        "loan": {
            **{key: value for key, value in BASE["loan"].items() if key != "foreclosure_penalty"},
            "foreclosurePenalty": 1_500,
        },
        "survival": BASE["survival"],
    }
    response = client.post("/api/finance/compute", json=payload)
    assert response.status_code == 422
    assert "foreclosurePenalty" in response.text
