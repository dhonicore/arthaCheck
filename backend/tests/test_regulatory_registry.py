"""P3 regulatory registry and evidence-status tests."""

from __future__ import annotations

from app.services.regulatory import deterministic_checks, deterministic_flags
from app.services.rbi_citations import RBI_CITATIONS


def test_registry_records_are_versioned_and_sourced() -> None:
    assert set(RBI_CITATIONS) >= {
        "kfsValidity",
        "kfsUnstatedCharges",
        "kfsInsurance",
        "digitalLendingCoolingOff",
        "penalCharges",
        "prePaymentCharges",
        "kfsApr",
    }
    for citation in RBI_CITATIONS.values():
        assert citation.rule_id
        assert citation.source_url.startswith("https://")
        assert citation.effective_date
        assert citation.last_verified
        assert citation.applicability
        assert citation.conditions
        assert citation.severity in {"low", "medium", "high"}


def test_kfs_validity_depends_on_tenor() -> None:
    short = "Validity: This offer is valid for 2 working days."
    long_tenor = deterministic_checks(short, tenure_months=24)
    assert long_tenor[0].status == "confirmed"

    unknown = deterministic_checks(short, tenure_months=None)
    assert unknown[0].status == "insufficient_info"

    one_day = deterministic_checks("Validity: 1 working day.", tenure_months=0)
    assert one_day[0].status == "pass"


def test_missing_clauses_are_insufficient_info_not_compliance() -> None:
    checks = deterministic_checks("Sanctioned amount: Rs.1,00,000.", tenure_months=24)
    by_id = {check.id: check for check in checks}
    assert by_id["quote_validity"].status == "insufficient_info"
    assert by_id["cooling_off_disclosure"].status == "insufficient_info"
    assert by_id["unstated_charges"].status == "insufficient_info"


def test_keyword_only_flags_are_potential_not_confirmed() -> None:
    text = (
        "Penal interest of 3% per month applies on overdue amounts.\n"
        "Foreclosure charge of 2% applies during the lock-in period.\n"
        "The loan cannot be cancelled after disbursement."
    )
    flags = deterministic_flags(text, (), principal=100_000, emi=5_000)
    assert flags
    assert all(flag.status == "potential" for flag in flags)
    assert all(flag.detection == "clause_text_match" for flag in flags)


def test_repayment_structure_is_routed_to_verification() -> None:
    checks = deterministic_checks(
        "The first EMI is deferred by one month and the loan has a balloon repayment.",
        tenure_months=24,
    )
    structure = next(check for check in checks if check.id == "repayment_structure")
    assert structure.status == "insufficient_info"
    assert "APR assumes level month-end EMIs" in structure.detail
