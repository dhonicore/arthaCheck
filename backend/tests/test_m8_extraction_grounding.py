"""Grounded extraction regression for label/value rows and derived figures."""

from __future__ import annotations

from app.services.audit import (
    _deterministic_fields,
    _grounded_in_quote,
    _labelled_value,
    _reconcile_deductions,
)

DOCUMENT = "\n".join(
    [
        "2 Sanctioned loan amount (INR) 1,00,000.00",
        "5 Instalment details (EMI) Monthly; 24 instalments; INR 4,848.66; first due 01-01-2027",
        "Loan tenure 24 months",
        "Processing fee (2.00%) 2,000.00 0.00",
        "GST on processing fee (18%) 360.00 0.00",
        "Insurance premium (illustrative, opted in) 0.00 1,200.00",
        "Stamp duty (illustrative) 0.00 300.00",
        "Valuation fee / other fees 0.00 0.00",
        "Total upfront deductions 2,360.00 1,500.00",
        "Fees and charges (INR) 3,860.00",
        "Interest rate and type 15.00% p.a., fixed, reducing balance",
    ]
)


def test_labelled_value_reads_the_row_and_keeps_paise() -> None:
    quote, principal = _labelled_value(DOCUMENT, r"(?:sanctioned amount|loan amount)")
    assert principal == 100000.0
    assert "1,00,000.00" in quote

    quote, emi = _labelled_value(DOCUMENT, r"(?:monthly emi|\bemi\b)")
    assert emi == 4848.66
    assert "4,848.66" in quote

    quote, fee = _labelled_value(DOCUMENT, r"processing fee")
    assert fee == 2000.0
    assert "2,000.00" in quote
    assert "360" not in quote


def test_deterministic_fields_ground_fees_and_deductions() -> None:
    fields = _deterministic_fields(DOCUMENT, (), "pasted_text")
    assert fields.principal.value == 100000.0
    assert fields.emi.value == 4848.66
    assert fields.processing_fee.value == 2000.0
    assert fields.bundled_insurance.value == 1200.0
    assert fields.stamp_duty.value == 300.0
    assert fields.other_charges.value == 0.0
    assert fields.deductions.value == 3860.0
    assert "3,860.00" in (fields.deductions.source.quote or "")


def test_derived_figure_is_not_grounded_by_a_subtotal_quote() -> None:
    processing_quote = "Processing fee (2.00%) 2,000.00"
    assert _grounded_in_quote(2000, processing_quote)
    assert not _grounded_in_quote(2360, processing_quote)
    assert _grounded_in_quote(15.0, "Interest rate and type 15.00% p.a.")


def test_reconcile_deductions_rejects_contradictory_subtotal() -> None:
    fields = _deterministic_fields(DOCUMENT, (), "pasted_text")
    assert fields.deductions.value == 3860.0
    # AI picks the single-column subtotal from "Total upfront deductions ...".
    contradicted = fields.model_copy(
        update={"deductions": fields.deductions.model_copy(update={"value": 2360.0, "confidence": "high"})}
    )
    fixed = _reconcile_deductions(contradicted, DOCUMENT)
    assert fixed.deductions.value == 3860.0
    assert fixed.deductions.confidence == "verify"


def test_reconcile_deductions_keeps_matching_value() -> None:
    fields = _deterministic_fields(DOCUMENT, (), "pasted_text")
    fixed = _reconcile_deductions(fields, DOCUMENT)
    assert fixed.deductions.value == 3860.0


def test_reconcile_deductions_derives_missing_from_fees() -> None:
    base = _deterministic_fields(DOCUMENT, (), "pasted_text")
    missing = base.model_copy(update={"deductions": base.deductions.model_copy(update={"value": None})})
    fixed = _reconcile_deductions(missing, DOCUMENT)
    assert fixed.deductions.value == 3860.0
    assert fixed.deductions.confidence == "verify"
