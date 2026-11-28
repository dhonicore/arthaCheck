"""Security regression tests: AI budgets, proxy identity, PDF resource limits."""

from __future__ import annotations

import json
from pathlib import Path

import httpx
import pymupdf
import pytest
from fastapi.testclient import TestClient
from starlette.requests import Request

from app.core.config import Settings
from app.core.rate_limit import AiBudgetLimiter, client_ip
from app.main import create_app
from app.schemas.ingestion import AuditRequest
from app.services import ingestion
from app.services.gemini import (
    GeminiClient,
    GeminiUnavailable,
    UsageLimitedGeminiClient,
)
from app.services.ingestion import MalformedDocument, extract_digital_pdf

SAMPLE_PDF = Path(__file__).resolve().parents[2] / "web" / "public" / "sample-kfs.pdf"

GOOD_GEMINI_OUTPUT = {
    "fields": {
        "principal": {"value": 100000, "confidence": "high", "quote": "Sanctioned amount: Rs.1,00,000", "page": 1},
        "emi": {"value": 5000, "confidence": "high", "quote": "Monthly EMI: Rs.5,000", "page": 1},
        "tenure": {"value": 24, "confidence": "high", "quote": "Tenure: 24 months", "page": 1},
        "deductions": {"value": 5200, "confidence": "verify", "quote": "Processing fee: Rs.5,200", "page": 1},
        "processing_fee": {"value": 5200, "confidence": "high", "quote": "Processing fee: Rs.5,200", "page": 1},
        "bundled_insurance": {"value": 4800, "confidence": "high", "quote": "Insurance: Rs.4,800", "page": 1},
        "stamp_duty": {"value": 0, "confidence": "high", "quote": "Stamp duty: Rs.0", "page": 1},
        "other_charges": {"value": 0, "confidence": "high", "quote": "Other charges: Rs.0", "page": 1},
        "advertised_rate": {"value": 14.0, "confidence": "high", "quote": "14% p.a.", "page": 1},
    },
    "flags": [],
}


def audit_payload() -> dict:
    return {
        "source_label": "Pasted offer",
        "source_type": "pasted_text",
        "text": "Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenure: 24 months.",
    }


def test_extracted_text_cap_rejects_oversized_pdf(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(ingestion, "MAX_EXTRACTED_CHARS", 10)
    with pytest.raises(MalformedDocument, match="too much text"):
        extract_digital_pdf(SAMPLE_PDF.read_bytes())


def test_extracted_text_cap_allows_normal_document(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(ingestion, "MAX_EXTRACTED_CHARS", 100_000)
    extraction = extract_digital_pdf(SAMPLE_PDF.read_bytes())
    assert extraction.text
    assert len(extraction.text) < 100_000


def test_pdf_page_cap_rejects_before_text_extraction() -> None:
    document = pymupdf.open()
    for _ in range(ingestion.MAX_PDF_PAGES + 1):
        page = document.new_page()
        page.insert_text((72, 72), "Sanctioned amount Rs.1,00,000")
    data = document.tobytes()
    document.close()
    with pytest.raises(MalformedDocument, match="too many pages"):
        extract_digital_pdf(data)


def test_non_pdf_is_rejected_before_parsing() -> None:
    with pytest.raises(MalformedDocument):
        extract_digital_pdf(b"%PDF- this is not really a pdf")
    with pytest.raises(MalformedDocument):
        extract_digital_pdf(b"")


def test_audit_request_rejects_unbounded_text() -> None:
    from pydantic import ValidationError

    with pytest.raises(ValidationError):
        AuditRequest(
            source_label="x",
            source_type="pasted_text",
            text="A" * 200_001,
        )


def test_ai_budget_limiter_bounds_concurrency_and_global_limit() -> None:
    limiter = AiBudgetLimiter(1)
    assert limiter.acquire("203.0.113.1", 2, 2) is True
    assert limiter.acquire("203.0.113.2", 2, 2) is False
    limiter.release()
    assert limiter.acquire("203.0.113.2", 2, 2) is True
    limiter.release()
    assert limiter.acquire("203.0.113.3", 2, 2) is False


def test_ai_budget_limiter_enforces_per_ip_limit() -> None:
    limiter = AiBudgetLimiter(2)
    assert limiter.acquire("203.0.113.1", 1, 10) is True
    assert limiter.acquire("203.0.113.1", 1, 10) is False
    limiter.release()
    assert limiter.acquire("203.0.113.1", 1, 10) is False


def test_ai_usage_limits_count_retry_fallback_attempts() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        if "gemini-3.5-flash:" in request.url.path:
            return httpx.Response(503, json={"error": {"message": "overloaded"}})
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": json.dumps(GOOD_GEMINI_OUTPUT)}]}}]},
        )

    limiter = AiBudgetLimiter(4)
    client = GeminiClient(
        "test-key",
        model="gemini-3.5-flash",
        max_attempts=2,
        total_timeout=16.0,
        transport=httpx.MockTransport(handler),
    )
    wrapper = UsageLimitedGeminiClient(client, limiter, "203.0.113.1", 2, 2)
    output = wrapper.generate_audit("Sanctioned amount: Rs.1,00,000")
    assert output.fields
    assert len(calls) == 2
    assert limiter.consume("203.0.113.1", 2, 2) is False


def test_timed_out_ai_request_releases_concurrency_slot() -> None:
    def timeout(request: httpx.Request) -> httpx.Response:
        raise httpx.TimeoutException("too slow")

    limiter = AiBudgetLimiter(1)
    client = GeminiClient(
        "test-key",
        model="gemini-3.5-flash",
        max_attempts=1,
        total_timeout=16.0,
        transport=httpx.MockTransport(timeout),
    )
    wrapper = UsageLimitedGeminiClient(client, limiter, "203.0.113.1", 10, 10)
    with pytest.raises(GeminiUnavailable) as failure:
        wrapper.generate_audit("Sanctioned amount: Rs.1,00,000")
    assert failure.value.reason == "timeout"
    assert limiter.acquire("203.0.113.2", 10, 10) is True
    limiter.release()


def test_client_ip_uses_rightmost_trusted_proxy_hop() -> None:
    scope = {
        "type": "http",
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/",
        "raw_path": b"/",
        "query_string": b"",
        "root_path": "",
        "headers": [(b"x-forwarded-for", b"198.51.100.10, 203.0.113.7, 203.0.113.9")],
        "client": ("127.0.0.1", 1234),
        "server": ("testserver", 80),
    }
    request = Request(scope)
    cidrs = ["127.0.0.1/32"]
    assert client_ip(request, True, 1, cidrs) == "203.0.113.9"
    assert client_ip(request, True, 2, cidrs) == "203.0.113.7"
    assert client_ip(request, False, 1, cidrs) == "127.0.0.1"


def test_forwarded_headers_require_trusted_proxy_boundary() -> None:
    scope = {
        "type": "http",
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/",
        "raw_path": b"/",
        "query_string": b"",
        "root_path": "",
        "headers": [(b"x-forwarded-for", b"203.0.113.9")],
        "client": ("198.51.100.5", 1234),
        "server": ("testserver", 80),
    }
    request = Request(scope)
    assert client_ip(request, True, 1, []) == "198.51.100.5"
    assert client_ip(request, True, 1, ["127.0.0.1/32"]) == "198.51.100.5"
    assert client_ip(request, True, 1, ["198.51.100.5/32"]) == "203.0.113.9"


def test_invalid_forwarded_ip_falls_back_to_peer() -> None:
    scope = {
        "type": "http",
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/",
        "raw_path": b"/",
        "query_string": b"",
        "root_path": "",
        "headers": [(b"x-forwarded-for", b"not-an-ip")],
        "client": ("198.51.100.5", 1234),
        "server": ("testserver", 80),
    }
    assert client_ip(Request(scope), True, 1, ["198.51.100.5/32"]) == "198.51.100.5"


def test_usage_limit_returns_deterministic_only(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.main.get_settings",
        lambda: Settings(
            gemini_api_key="dummy",
            gemini_ai_limit_global_per_minute=0,
            gemini_ai_limit_per_ip_per_minute=0,
            gemini_ai_max_concurrency=1,
        ),
    )
    response = TestClient(create_app()).post("/api/audit", json=audit_payload())
    assert response.status_code == 200
    body = response.json()
    assert body["ai_status"] == "semantic_unavailable"
    assert any("AI usage limit reached" in note for note in body["notes"])
    assert body["semantic_flags"] == []
    assert len(body["deterministic_checks"]) == 3


def test_production_rejects_server_side_pdf_bytes(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        "app.main.get_settings",
        lambda: Settings(
            environment="production",
            cors_origins=["https://app.example"],
            gemini_api_key="dummy",
            trusted_proxy_cidrs=[],
        ),
    )
    payload = audit_payload()
    payload["pdf_base64"] = "Zm9v"
    response = TestClient(create_app()).post("/api/audit", json=payload)
    assert response.status_code == 400
    assert "Server-side PDF parsing is disabled" in response.json()["detail"]


def test_gemini_attempts_are_bounded() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        return httpx.Response(503, json={"error": {"message": "overloaded"}})

    client = GeminiClient(
        "test-key",
        model="gemini-3.5-flash",
        max_attempts=2,
        total_timeout=16.0,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(GeminiUnavailable) as failure:
        client.generate_audit("Sanctioned amount: Rs.1,00,000")
    assert failure.value.reason == "api_failure"
    assert len(calls) == 2


def test_gemini_total_deadline_prevents_fallback_calls(monkeypatch: pytest.MonkeyPatch) -> None:
    ticks = iter([0.0, 100.0, 100.0])
    monkeypatch.setattr("app.services.gemini.time.monotonic", lambda: next(ticks, 100.0))
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "{}"}]}}]})

    client = GeminiClient(
        "test-key",
        model="gemini-3.5-flash",
        max_attempts=2,
        total_timeout=1.0,
        transport=httpx.MockTransport(handler),
    )
    with pytest.raises(GeminiUnavailable) as failure:
        client.generate_audit("Sanctioned amount: Rs.1,00,000")
    assert failure.value.reason == "timeout"
    assert calls == []


def test_trusted_proxy_cidrs_parse_from_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TRUSTED_PROXY_CIDRS", '["127.0.0.1/32"]')
    assert Settings().trusted_proxy_cidrs == ["127.0.0.1/32"]


def test_invalid_trusted_proxy_cidrs_are_rejected() -> None:
    with pytest.raises(ValueError):
        Settings(trusted_proxy_cidrs=["not-a-cidr"])


def test_default_ai_limits_are_bounded() -> None:
    settings = Settings()
    assert settings.gemini_model == "gemini-3.5-flash-lite"
    assert settings.gemini_max_attempts == 2
    assert settings.gemini_total_timeout_seconds == 16.0
    assert settings.gemini_ai_limit_per_ip_per_minute == 20
    assert settings.gemini_ai_limit_global_per_minute == 120
    assert settings.gemini_ai_max_concurrency == 4
    assert settings.trusted_proxy_hops == 1
    assert settings.trusted_proxy_cidrs == []


def test_render_blueprint_uses_verified_model_and_dashboard_secrets() -> None:
    import yaml

    root = Path(__file__).resolve().parents[2]
    blueprint = yaml.safe_load((root / "render.yaml").read_text())
    env_vars = {item["key"]: item for item in blueprint["services"][0]["envVars"]}
    assert env_vars["GEMINI_MODEL"]["value"] == "gemini-3.5-flash-lite"
    assert env_vars["TRUSTED_PROXY_CIDRS"]["value"] == "[]"
    for key in ("CORS_ORIGINS", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "GEMINI_API_KEY"):
        assert env_vars[key].get("sync") is False
        assert "value" not in env_vars[key]
