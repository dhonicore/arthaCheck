"""P4 deterministic extraction cross-checks; Gemini confidence is not trusted alone."""

from __future__ import annotations

from app.schemas.ingestion import ExtractedFieldSchema, ExtractedFieldsBundle
from app.services.audit import _cross_check_extraction


def field(value, confidence="high"):
    return ExtractedFieldSchema(value=value, confidence=confidence)


def bundle(**overrides):
    base = {
        "principal": field(100_000),
        "emi": field(5_000),
        "tenure": field(24),
        "deductions": field(5_200),
        "processing_fee": field(5_200),
        "bundled_insurance": field(0),
        "stamp_duty": field(0),
        "other_charges": field(0),
        "advertised_rate": field(18.16),
    }
    base.update(overrides)
    return ExtractedFieldsBundle(**base)


def test_consistent_fields_stay_confident() -> None:
    fields, reasons = _cross_check_extraction(bundle())
    assert reasons == []
    assert fields.emi.confidence == "high"
    assert fields.advertised_rate.confidence == "high"


def test_inconsistent_rate_and_emi_are_downgraded_with_a_reason() -> None:
    fields, reasons = _cross_check_extraction(bundle(advertised_rate=field(14.0)))
    assert fields.emi.confidence == "verify"
    assert fields.advertised_rate.confidence == "verify"
    assert reasons and "stated rate implies" in reasons[0]


def test_repayment_below_principal_is_downgraded() -> None:
    fields, reasons = _cross_check_extraction(bundle(emi=field(3_000), advertised_rate=field(None, "verify")))
    assert fields.emi.confidence == "verify"
    assert fields.tenure.confidence == "verify"
    assert reasons and "below the loan amount" in reasons[0]


def test_deductions_above_principal_are_downgraded() -> None:
    fields, reasons = _cross_check_extraction(bundle(deductions=field(120_000)))
    assert fields.deductions.confidence == "verify"
    assert reasons and "not below the loan amount" in reasons[0]
