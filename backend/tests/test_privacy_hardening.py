"""Privacy hardening: scrubber coverage, fail-closed and outbound payloads.

These tests inspect the actual HTTP request built for Gemini. Asserting only
the scrubber output is not enough: a pipeline bug can still send the original
text, and `pii_sent: false` is a response flag, not proof.
"""

from __future__ import annotations

import base64
import json

import httpx
import pymupdf
import pytest

from app.schemas.ingestion import AuditRequest
from app.services import audit as audit_module
from app.services.audit import run_audit
from app.services.gemini import GeminiClient
from app.services.pii import ScrubResult, scrub_pii

GOOD_OUTPUT = {
    "fields": {
        "principal": {"value": 100000, "confidence": "high", "quote": "Sanctioned amount: Rs.1,00,000", "page": 1},
        "emi": {"value": 5000, "confidence": "high", "quote": "Monthly EMI: Rs.5,000", "page": 1},
        "tenure": {"value": 24, "confidence": "high", "quote": "Loan tenure: 24 months", "page": 1},
        "deductions": {"value": 5200, "confidence": "verify", "quote": "Processing fee: Rs.5,200", "page": 1},
        "processing_fee": {"value": 5200, "confidence": "high", "quote": "Processing fee: Rs.5,200", "page": 1},
        "bundled_insurance": {"value": None, "confidence": "verify", "quote": None, "page": None},
        "stamp_duty": {"value": None, "confidence": "verify", "quote": None, "page": None},
        "other_charges": {"value": None, "confidence": "verify", "quote": None, "page": None},
        "advertised_rate": {"value": 14.0, "confidence": "verify", "quote": "14% p.a.", "page": 1},
    },
    "flags": [],
}


def _gemini_response() -> httpx.Response:
    return httpx.Response(
        200,
        json={"candidates": [{"content": {"parts": [{"text": json.dumps(GOOD_OUTPUT)}]}}]},
    )


def _capturing_client() -> tuple[GeminiClient, list[httpx.Request]]:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return _gemini_response()

    return GeminiClient("test-key", transport=httpx.MockTransport(handler)), seen


def _payload_text(request: httpx.Request) -> str:
    return json.dumps(json.loads(request.content))


PII_TEXT = (
    "Borrower Name: Aarav Sharma — PAN: ABCDE1234F — Sanctioned amount: Rs.1,00,000\n"
    "Aadhaar: 1234 5678 9012\n"
    "Aadhaar: 1234 5678 9012\n"
    "Mobile: +91 98765 43210\n"
    "Email: aarav.sharma@example.com for the sanctioned amount\n"
    "Address: 42 MG Road, Pune 411001\n"
    "DOB: 15/08/1990\n"
    "IFSC: HDFC0001234\n"
    "Customer ID: CUST-998877\n"
    "Monthly EMI: Rs.5,000\n"
    "Loan tenure: 24 months\n"
    "Processing fee: Rs.5,200\n"
    "Favourite colour: teal, unrelated to the offer\n"
)


def test_extended_identifiers_are_masked_and_safe() -> None:
    result = scrub_pii(PII_TEXT)
    assert result.safe_to_transmit is True
    assert set(result.categories) == {
        "Name",
        "PAN",
        "Aadhaar",
        "Phone",
        "Email",
        "Address",
        "DOB",
        "IFSC",
        "Customer ID",
    }
    for raw in (
        "Aarav Sharma",
        "ABCDE1234F",
        "1234 5678 9012",
        "98765 43210",
        "aarav.sharma@example.com",
        "42 MG Road",
        "15/08/1990",
        "HDFC0001234",
        "CUST-998877",
    ):
        assert raw not in result.text
    for mask in ("[redacted-name]", "PAN-XXXXX", "AADHAAR-XXXX", "PHONE-XXXXXX", "[redacted-email]", "[redacted-address]", "[redacted-dob]", "IFSC-XXXXXX", "ID-XXXXXX"):
        assert mask in result.text


def test_outbound_gemini_body_contains_no_raw_identifiers_and_only_allowlisted_rows() -> None:
    client, seen = _capturing_client()
    outcome = run_audit(
        AuditRequest(source_label="Pasted offer", source_type="pasted_text", text=PII_TEXT),
        client=client,
    )
    assert outcome.response.ai_status == "semantic_complete"
    assert len(seen) == 1
    payload = _payload_text(seen[0])

    for raw in (
        "Aarav Sharma",
        "ABCDE1234F",
        "1234 5678 9012",
        "98765 43210",
        "aarav.sharma@example.com",
        "42 MG Road",
        "15/08/1990",
        "HDFC0001234",
        "CUST-998877",
        "Favourite colour",
    ):
        assert raw not in payload
    assert "PAN-XXXXX" in payload
    # The non-financial line is not needed for the audit and is not sent.
    assert "teal" not in payload
    assert outcome.response.pii_scrub.safe_to_transmit is True
    assert outcome.response.pii_scrub.residual_categories == []


def test_residual_identifier_fails_closed_without_network(monkeypatch: pytest.MonkeyPatch) -> None:
    def unsafe(text: str) -> ScrubResult:
        return ScrubResult(
            text="Sanctioned amount: masked",
            categories=("PAN",),
            performed=True,
            residual_categories=("PAN",),
        )

    monkeypatch.setattr(audit_module, "scrub_pii", unsafe)
    client, seen = _capturing_client()
    outcome = run_audit(
        AuditRequest(source_label="Pasted offer", source_type="pasted_text", text="PAN: ABCDE1234F"),
        client=client,
    )
    assert seen == []
    assert outcome.response.ai_status == "semantic_unavailable"
    assert outcome.response.pii_scrub.safe_to_transmit is False
    assert "PAN" in outcome.response.pii_scrub.residual_categories
    assert any("No external AI audit was sent" in note for note in outcome.response.notes)


def test_scrubber_exception_fails_closed_without_network(monkeypatch: pytest.MonkeyPatch) -> None:
    def broken(text: str) -> ScrubResult:
        raise RuntimeError("regex engine failure")

    monkeypatch.setattr(audit_module, "scrub_pii", broken)
    client, seen = _capturing_client()
    outcome = run_audit(
        AuditRequest(source_label="Pasted offer", source_type="pasted_text", text="Sanctioned amount: Rs.1,00,000"),
        client=client,
    )
    assert seen == []
    assert outcome.response.ai_status == "semantic_unavailable"
    assert outcome.response.pii_scrub.safe_to_transmit is False
    assert "scrubber_error" in outcome.response.pii_scrub.residual_categories


def _pdf_with(lines: list[str]) -> bytes:
    document = pymupdf.open()
    page = document.new_page()
    for index, line in enumerate(lines):
        page.insert_text((72, 72 + index * 18), line)
    data = document.tobytes()
    document.close()
    return data


def test_dev_pdf_path_scrubs_extracted_text_before_gemini() -> None:
    pdf = _pdf_with(
        [
            "Borrower Name: Aarav Sharma",
            "PAN: ABCDE1234F — Sanctioned amount: Rs.1,00,000",
            "Monthly EMI: Rs.5,000",
            "Loan tenure: 24 months",
            "Processing fee: Rs.5,200",
        ]
    )
    client, seen = _capturing_client()
    outcome = run_audit(
        AuditRequest(
            source_label="Local PDF",
            source_type="pasted_text",
            text="local PDF extraction",
            pdf_base64=base64.b64encode(pdf).decode("ascii"),
        ),
        client=client,
        pdf_bytes=pdf,
    )
    assert outcome.response.ingestion_tier == "tier1_pymupdf"
    assert len(seen) == 1
    payload = _payload_text(seen[0])
    assert "ABCDE1234F" not in payload
    assert "Aarav Sharma" not in payload
    assert "PAN-XXXXX" in payload
    assert outcome.response.pii_scrub.safe_to_transmit is True


def test_image_note_does_not_claim_server_verified_pixels() -> None:
    client, _seen = _capturing_client()
    outcome = run_audit(
        AuditRequest(
            source_label="Screenshot",
            source_type="redacted_image",
            text="Sanctioned amount: Rs.1,00,000\nMonthly EMI: Rs.5,000\nLoan tenure: 24 months",
            redacted_image_base64=base64.b64encode(b"not-a-real-image").decode("ascii"),
            image_mime_type="image/png",
        ),
        client=client,
    )
    assert any("cannot verify" in note and "pixel-level" in note for note in outcome.response.notes)
