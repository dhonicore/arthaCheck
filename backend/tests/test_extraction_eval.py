"""Extraction evaluation goldens: offline regression gate.

Runs fully offline (no network, no key, no cost) in two modes:
  deterministic : the regex + reconciliation baseline via run_audit (no AI).
  mocked        : run_audit against a perfect-AI mock; measures the guardrail
                  ceiling. The raw mocked score is harness scaffolding and is
                  never a claim about any real model.

Live measurement is backend/scripts/eval_extraction.py --mode live (opt-in,
bounded, synthetic fixtures only) and never runs in CI.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND / "scripts"))

import eval_extraction as ev

FIELDS = list(ev.FIELDS)

PII_LIKE = (
    re.compile(r"\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b"),  # Aadhaar-shaped
    re.compile(r"(?:\+91[-\s]?)?(?:\b0)?\b[6-9]\d{4}[-\s]?\d{5}\b"),  # phone-shaped
    re.compile(r"\b\d{9,18}\b"),  # account-shaped
)


def _fixtures() -> list[dict]:
    return ev.load_fixtures()


def test_golden_set_shape_and_synthetic_only() -> None:
    fixtures = _fixtures()
    assert 15 <= len(fixtures) <= 20, f"expected 15-20 fixtures, got {len(fixtures)}"
    ids = [f["id"] for f in fixtures]
    assert len(set(ids)) == len(ids), "fixture ids must be unique"
    categories = {f.get("category") for f in fixtures}
    for required in ("clean", "missing-field", "ocr-noise", "injection"):
        assert required in categories, f"missing diversity category: {required}"
    for fixture in fixtures:
        assert set(fixture["expected_fields"]) == set(FIELDS), fixture["id"]
        assert fixture["text"].strip(), fixture["id"]
        assert "Fictional" in fixture["text"], f"{fixture['id']} must be marked synthetic"
        for pattern in PII_LIKE:
            assert not pattern.search(fixture["text"]), f"{fixture['id']} looks like real PII"


def test_deterministic_baseline_offline() -> None:
    fixtures = _fixtures()
    result = ev.evaluate_deterministic(fixtures)
    summary = result["summary"]
    assert summary["fixtures"] == len(fixtures)
    assert summary["n_scored"] == len(fixtures) * 9  # exact denominator
    assert summary["n_expected_present"] + summary["n_expected_missing"] == summary["n_scored"]
    assert summary["field_accuracy"] >= 0.95, summary
    assert summary["precision"] >= 0.95, summary
    assert summary["recall"] >= 0.95, summary
    assert summary["flag_precision"] >= 0.95, summary
    assert summary["flag_recall"] >= 0.95, summary
    assert summary["schema_validity_rate"] == 1.0
    # Derived totals are labelled, not hidden: every shown value is either
    # verbatim-grounded or backed by reconstructing component evidence.
    assert summary["unsupported_value_count"] == 0, summary
    assert summary["unsupported_value_rate"] == 0.0, summary
    for row in result["per_fixture"]:
        assert row["ai_status"] == "semantic_unavailable", row["id"]
        assert "failure_reason" not in row, row["id"]
    derived = [r for r in result["per_fixture"] if r["id"] == "net-disbursement-reconcile"][0]
    assert derived["unsupported_values"] == [] and derived["field_mismatches"] == []


def test_mocked_ceiling_never_counts_fallback_as_ai_success() -> None:
    fixtures = _fixtures()
    det = ev.evaluate_deterministic(fixtures)["summary"]
    mocked = ev.evaluate_mocked(fixtures)
    summary = mocked["summary"]
    for row in mocked["per_fixture"]:
        # Raw vs final are separate keys by construction: the mock states the
        # answers, the pipeline merges them. A fallback must never inflate
        # a "raw AI" score because no raw-AI score is read from final output.
        assert row["raw_mocked_mismatches"] == [], row["id"]
        # A fixture with no allowlisted financial/clause line is deliberately
        # not transmitted. It must be recorded as such, never as a success.
        if row["excerpt_sent"]:
            assert row["ai_status"] == "semantic_complete", row["id"]
        else:
            assert row["ai_status"] == "semantic_unavailable", row["id"]
        assert row["final_mismatches"] == [], row["id"]
    assert summary["excerpts_sent"] + summary["excerpts_skipped_no_allowlisted_content"] == len(fixtures)
    assert summary["field_accuracy"] >= det["field_accuracy"], (summary, det)
    assert summary["schema_validity_rate"] == 1.0
