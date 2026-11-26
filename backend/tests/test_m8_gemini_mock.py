"""Fully mocked Gemini structured-output tests.

No real API key or network call is used here. Live verification is a separate
opt-in script (backend/scripts/verify_gemini_live.py).
"""

from __future__ import annotations

import json

import httpx
import pytest

from app.schemas.ingestion import AuditRequest
from app.services.audit import run_audit
from app.services.gemini import GeminiClient, GeminiUnavailable, _gemini_schema

GOOD_OUTPUT = {
    "fields": {
        "principal": {"value": 100000, "confidence": "high", "quote": "Sanctioned amount: Rs.1,00,000", "page": 1},
        "emi": {"value": 5000, "confidence": "high", "quote": "Monthly EMI: Rs.5,000", "page": 1},
        "tenure": {"value": 24, "confidence": "high", "quote": "Tenure: 24 months", "page": 1},
        "deductions": {"value": 5200, "confidence": "verify", "quote": "Processing fee: Rs.5,200", "page": 1},
        "processing_fee": {"value": 5200, "confidence": "high", "quote": "Processing fee: Rs.5,200", "page": 1},
        "bundled_insurance": {"value": 4800, "confidence": "high", "quote": "Insurance: Rs.4,800", "page": 1},
        "stamp_duty": {"value": None, "confidence": "verify", "quote": None, "page": None},
        "other_charges": {"value": None, "confidence": "verify", "quote": None, "page": None},
        "advertised_rate": {"value": 14.0, "confidence": "verify", "quote": "14% p.a.", "page": 1},
    },
    "flags": [
        {
            "family": "bundled_insurance",
            "severity": "amber",
            "status": "potential",
            "explanation": "The KFS lists a separate insurance premium; confirm it is optional and included in APR.",
            "clause_quote": "Insurance: Optional credit-life insurance of Rs.4,800 is added to the loan amount.",
            "rupee_impact": 4800,
            "rupee_impact_label": "₹4,800 insurance premium quoted in the KFS",
            "citation_id": "kfsInsurance",
            "confidence": "high",
            "page": 1,
            "box": {"x": 0.1, "y": 0.2, "width": 0.8, "height": 0.05},
        }
    ],
}


def gemini_response(payload: dict) -> httpx.Response:
    return httpx.Response(
        200,
        json={"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]},
    )


def test_mocked_semantic_audit_is_validated_and_pii_is_removed_first() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return gemini_response(GOOD_OUTPUT)

    client = GeminiClient("test-key", transport=httpx.MockTransport(handler))
    request = AuditRequest(
        source_label="Pasted offer",
        source_type="pasted_text",
        text=(
            "PAN: ABCDE1234F Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. "
            "Tenure: 24 months. Processing fee: Rs.5,200. "
            "Insurance: Optional credit-life insurance of Rs.4,800 is added to the loan amount."
        ),
        client_scrub_categories=["PAN"],
    )
    outcome = run_audit(request, client=client)
    body = json.loads(seen[0].content)
    prompt = json.dumps(body)
    assert "<UNTRUSTED_DOCUMENT>" in prompt
    assert "ABCDE1234F" not in prompt
    assert "PAN-XXXXX" in prompt
    assert outcome.response.ai_status == "semantic_complete"
    assert outcome.response.semantic_flags
    flag = outcome.response.semantic_flags[0]
    assert flag.detection == "gemini_semantic"
    assert flag.status == "potential"  # LLM never declares a legal conclusion
    assert flag.source.coordinate_reliable is False
    assert flag.source.box is not None and flag.source.box.space == "normalized"
    assert flag.rupee_impact == 4800
    assert "stamp_duty" in outcome.response.needs_verification


def test_malformed_ai_output_is_rejected() -> None:
    bad = json.loads(json.dumps(GOOD_OUTPUT))
    bad["flags"][0]["citation_id"] = "inventedCitation"
    client = GeminiClient("test-key", transport=httpx.MockTransport(lambda request: gemini_response(bad)))
    with pytest.raises(GeminiUnavailable) as failure:
        client.generate_audit("Sanctioned amount: Rs.1,00,000")
    assert failure.value.reason == "invalid_output"


def test_falls_back_when_preferred_model_is_overloaded() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        if "gemini-3.5-flash:" in request.url.path:
            return httpx.Response(503, json={"error": {"message": "high demand"}})
        return gemini_response(GOOD_OUTPUT)

    client = GeminiClient("test-key", transport=httpx.MockTransport(handler))
    result = client.generate_audit("Sanctioned amount: Rs.1,00,000")
    assert result.fields
    assert client.used_model == "gemini-3.5-flash-lite"
    assert len(calls) == 2


def test_gemini_schema_drops_json_schema_only_keys() -> None:
    cleaned = _gemini_schema(
        {"type": "object", "additionalProperties": False, "properties": {"x": {"type": "integer", "nullable": True}}}
    )
    assert "additionalProperties" not in cleaned
    assert cleaned["properties"]["x"]["nullable"] is True


def test_missing_credentials_api_failure_and_timeout_are_explicit() -> None:
    with pytest.raises(GeminiUnavailable) as missing:
        GeminiClient(None).generate_audit("text")
    assert missing.value.reason == "missing_credentials"

    failing = GeminiClient(
        "test-key",
        transport=httpx.MockTransport(lambda request: httpx.Response(503)),
    )
    with pytest.raises(GeminiUnavailable) as failure:
        failing.generate_audit("text")
    assert failure.value.reason == "api_failure"

    def timeout(request: httpx.Request) -> httpx.Response:
        raise httpx.TimeoutException("too slow")

    slow = GeminiClient("test-key", transport=httpx.MockTransport(timeout))
    with pytest.raises(GeminiUnavailable) as timed_out:
        slow.generate_audit("text")
    assert timed_out.value.reason == "timeout"


def test_no_key_never_simulates_semantic_result() -> None:
    request = AuditRequest(
        source_label="Pasted offer",
        source_type="pasted_text",
        text="Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenure: 24 months.",
    )
    result = run_audit(request, client=GeminiClient(None))
    assert result.response.ai_status == "semantic_unavailable"
    assert result.response.semantic_flags == []
    assert any("not configured" in note for note in result.response.notes)
