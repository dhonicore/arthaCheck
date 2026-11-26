"""Deployment hardening checks: production config, limits and rate limiting."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.rate_limit import RateLimiter
from app.main import create_app


def test_production_rejects_localhost_cors_origins() -> None:
    with pytest.raises(ValueError, match="local development origins"):
        Settings(environment="production", cors_origins=["https://app.example", "http://localhost:3000"])


def test_production_accepts_real_https_origin() -> None:
    settings = Settings(
        environment="production", cors_origins=["https://app.example"], supabase_url=None
    )
    assert settings.is_production is True
    assert settings.cors_origins == ["https://app.example"]


def test_production_requires_service_role_key_for_supabase() -> None:
    with pytest.raises(ValueError, match="SUPABASE_SERVICE_ROLE_KEY"):
        Settings(
            environment="production",
            cors_origins=["https://app.example"],
            supabase_url="https://example.supabase.co",
            supabase_key="publishable-only",
            supabase_service_role_key=None,
        )
    settings = Settings(
        environment="production",
        cors_origins=["https://app.example"],
        supabase_url="https://example.supabase.co",
        supabase_service_role_key="server-side-secret",
    )
    assert settings.supabase_secret_available is True


def test_sliding_window_blocks_after_limit() -> None:
    limiter = RateLimiter()
    assert [limiter.allow("audit", "203.0.113.1", 2) for _ in range(3)] == [True, True, False]
    assert limiter.allow("audit", "203.0.113.2", 2) is True


def test_oversized_body_is_rejected_before_parsing(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.main.get_settings", lambda: Settings(max_upload_bytes=10))
    client = TestClient(create_app())
    response = client.post(
        "/api/audit",
        json={
            "source_label": "Pasted offer",
            "source_type": "pasted_text",
            "text": "x" * 70_000,
        },
    )
    assert response.status_code == 413


def test_api_responses_include_baseline_security_headers() -> None:
    response = TestClient(create_app()).get("/api/health")
    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
