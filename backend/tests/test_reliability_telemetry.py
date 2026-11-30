"""Reliability + telemetry regression gate (all offline, no network, no key).

Covers Step 2: derived-value labelling, citation page/box validation,
typed privacy-safe telemetry, and the evaluation runner's replay / pacing /
429-stop behaviour.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from unittest import mock

import httpx
import pytest

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND / "scripts"))

import eval_extraction as ev
from app.schemas.ingestion import AuditRequest, GeminiAuditOutput
from app.services.audit import (
    _page_count_of,
    _semantic_flags,
    _source,
    _valid_page,
    _value_supported,
    run_audit,
)
from app.services.gemini import GeminiClient, GeminiUnavailable

FIELDS = list(ev.FIELDS)


def _fixtures() -> dict[str, dict]:
    payload = json.loads((BACKEND / "tests" / "fixtures" / "extraction_golden.json").read_text())
    return {f["id"]: f for f in payload["fixtures"]}


def _audit(text: str, client=None):
    request = AuditRequest(source_label="eval:test", source_type="pasted_text", text=text)
    return run_audit(request, client=client or GeminiClient(None))


# ---- 1. Derived-value grounding -------------------------------------------

def test_derived_total_lists_components_not_a_misleading_quote() -> None:
    fixtures = _fixtures()
    outcome = _audit(fixtures["net-disbursement-reconcile"]["text"])
    deductions = outcome.response.fields.deductions
    assert deductions.value == 3860.0
    source = deductions.source
    assert source is not None and source.derivation == "derived"
    assert source.quote is None  # never a fee line masquerading as the total
    assert source.derived_from, "derived totals must list supporting components"
    assert _value_supported(deductions.value, source)
    assert outcome.telemetry is not None
    assert outcome.telemetry.rejected_unsupported_values == []


def test_verbatim_total_line_is_still_quoted() -> None:
    fixtures = _fixtures()
    outcome = _audit(fixtures["conflicting-deductions"]["text"])
    deductions = outcome.response.fields.deductions
    assert deductions.value == 3860.0
    assert deductions.confidence == "verify"
    assert deductions.source is not None and deductions.source.derivation == "verbatim"
    assert deductions.source.quote == "Fees and charges (INR) 3,860.00"


def test_contradicted_quote_is_not_kept_after_reconcile() -> None:
    fixtures = _fixtures()
    base = _audit(fixtures["clean-full"]["text"]).response.fields
    contradicted = base.model_copy(
        update={"deductions": base.deductions.model_copy(update={"value": 2360.0, "confidence": "high"})}
    )
    assert contradicted.deductions.source is not None
    from app.services.audit import _reconcile_deductions

    fixed = _reconcile_deductions(contradicted, fixtures["clean-full"]["text"])
    assert fixed.deductions.value == 3860.0
    assert fixed.deductions.confidence == "verify"
    assert fixed.deductions.source is not None
    assert "2,360" not in (fixed.deductions.source.quote or "")


# ---- 2. Citation page / box validation ------------------------------------

def test_valid_page_clamps_unknown_upper_bound() -> None:
    assert _valid_page(None, 3) == (None, 0)
    assert _valid_page(2, 3) == (2, 0)
    assert _valid_page(99, 3) == (None, 1)
    assert _valid_page(2, None) == (2, 0)  # unknown length: cannot judge


def test_source_drops_out_of_range_page() -> None:
    source = _source("Some clause Rs.1,000", 99, (), "pasted_text", page_count=3)
    assert source.page is None
    assert source.coordinate_reliable is False


def test_semantic_flag_drops_invalid_box_and_page() -> None:
    from app.schemas.ingestion import GeminiFlagOutput

    def flag(page, box):
        return GeminiFlagOutput(
            family="bundled_insurance",
            severity="amber",
            status="potential",
            explanation="x",
            clause_quote="Insurance of Rs.4,800 is added.",
            rupee_impact=4800,
            rupee_impact_label="quoted",
            citation_id="kfsInsurance",
            confidence="verify",
            page=page,
            box=box,
        )

    good_box = {"x": 0.1, "y": 0.2, "width": 0.5, "height": 0.1}
    bad_box = {"x": 0.8, "y": 0.2, "width": 0.5, "height": 0.1}  # x + width > 1
    ai = GeminiAuditOutput(
        fields={n: {"value": None, "confidence": "verify", "quote": None, "page": None} for n in FIELDS},
        flags=[flag(1, good_box), flag(1, bad_box), flag(9, None)],
    )
    flags, boxes_dropped, pages_dropped = _semantic_flags(ai, (), "pasted_text", page_count=1)
    assert boxes_dropped == 1
    assert pages_dropped == 1  # page 9 of a 1-page document
    assert flags[0].source.box is not None and flags[0].source.coordinate_reliable is False
    assert flags[1].source.box is None  # invalid geometry never highlights
    assert flags[1].source.coordinate_reliable is False
    assert flags[2].source.page is None


def test_page_count_of_spans() -> None:
    assert _page_count_of(()) is None


# ---- 3. Telemetry is typed and privacy-safe --------------------------------

def _mock_client(payload: dict, status: int = 200) -> GeminiClient:
    def handler(request: httpx.Request) -> httpx.Response:
        if status != 200:
            return httpx.Response(status, json={"error": {"message": "quota hit"}})
        return httpx.Response(
            200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]}
        )

    return GeminiClient("eval-harness-key", transport=httpx.MockTransport(handler))


def test_deterministic_telemetry_has_timings_and_no_content() -> None:
    fixtures = _fixtures()
    text = fixtures["clean-minimal"]["text"]
    outcome = _audit(text)
    telemetry = outcome.telemetry
    assert telemetry is not None
    assert telemetry.ai_status == "semantic_unavailable"
    assert telemetry.missing_ai_fields == []
    assert telemetry.rejected_unsupported_values == []
    assert telemetry.page_count is None  # pasted text: length unknown
    for stage in ("scrub_ms", "extract_ms", "deterministic_ms", "ai_ms", "merge_ms"):
        assert getattr(telemetry, stage) >= 0.0
    dump = telemetry.model_dump_json()
    assert "1,00,000" not in dump and "5,000" not in dump and "Fictional" not in dump


def test_mocked_telemetry_records_model_attempts_and_fields() -> None:
    fixtures = _fixtures()
    fixture = fixtures["clean-minimal"]
    outcome = _audit(fixture["text"], _mock_client(ev._perfect_ai_payload(fixture["expected_fields"])))
    telemetry = outcome.telemetry
    assert telemetry is not None
    assert telemetry.ai_status == "semantic_complete"
    assert sorted(telemetry.missing_ai_fields) == sorted(
        ["deductions", "processing_fee", "bundled_insurance", "stamp_duty", "other_charges", "advertised_rate"]
    )
    assert telemetry.rejected_unsupported_values == []
    assert telemetry.inference is not None
    assert telemetry.inference.model_used is not None
    assert len(telemetry.inference.attempts) == 1
    assert telemetry.inference.attempts[0].outcome == "ok"
    dump = telemetry.model_dump_json()
    assert "eval-harness-key" not in dump  # credentials never logged
    assert "Fictional" not in dump and "1,00,000" not in dump


def test_ungrounded_ai_value_is_rejected_and_counted() -> None:
    text = (
        "Fictional KFS for evaluation only.\nSanctioned amount: Rs.1,00,000. "
        "Monthly EMI: Rs.5,000. Tenure: 24 months."
    )
    payload = ev._perfect_ai_payload(
        {"principal": 100000.0, "emi": 5000.0, "tenure": 24.0, "deductions": 99999.0,
         "processing_fee": None, "bundled_insurance": None, "stamp_duty": None,
         "other_charges": None, "advertised_rate": None}
    )
    # Corrupt the deductions quote so 99999 is not grounded in it.
    payload["fields"]["deductions"]["quote"] = "Processing fee: Rs.5,200."
    outcome = _audit(text, _mock_client(payload))
    assert outcome.response.fields.deductions.value is None
    assert outcome.telemetry is not None
    assert "deductions" in outcome.telemetry.rejected_unsupported_values
    assert outcome.telemetry.inference is not None
    # Proposed-but-dropped counts as rejected; never-proposed counts as missing.
    assert "deductions" not in outcome.telemetry.inference.missing_ai_fields
    assert sorted(outcome.telemetry.inference.missing_ai_fields) == sorted(
        ["processing_fee", "bundled_insurance", "stamp_duty", "other_charges", "advertised_rate"]
    )


def test_client_telemetry_covers_retry_path() -> None:
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        if calls["n"] == 1:
            return httpx.Response(503, json={"error": {"message": "overloaded"}})
        return httpx.Response(
            200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(ev._perfect_ai_payload({}))}]}}]}
        )

    client = GeminiClient("k", transport=httpx.MockTransport(handler))
    output = client.generate_audit("Sanctioned amount: Rs.1,00,000")
    assert output is not None
    assert client.used_model == "gemini-3.5-flash-lite"  # fell back past the 503
    assert client.last_telemetry is not None
    assert [a.outcome for a in client.last_telemetry.attempts] == ["http_error", "ok"]
    assert client.last_telemetry.fallback_reason is None
    dump = client.last_telemetry.model_dump_json()
    assert "1,00,000" not in dump and "Sanctioned" not in dump


def test_invalid_output_telemetry_names_fallback() -> None:
    bad = ev._perfect_ai_payload({})
    bad["flags"] = [{"family": "bundled_insurance"}]  # schema-invalid
    client = _mock_client(bad)
    with pytest.raises(GeminiUnavailable) as failure:
        client.generate_audit("Sanctioned amount: Rs.1,00,000")
    assert failure.value.reason == "invalid_output"
    assert client.last_telemetry is not None
    assert client.last_telemetry.fallback_reason == "invalid_output"
    assert any(a.outcome == "invalid_output" for a in client.last_telemetry.attempts)


# ---- 4. Runner: replay, pacing, 429 stop ------------------------------------

def test_concurrent_audits_keep_request_scoped_telemetry() -> None:
    """Two simultaneous audits with separate clients must not mix telemetry.

    Regression cover for the per-request client construction in the audit
    route: last_telemetry/used_model live on the client, so sharing one
    client across requests would let concurrent audits overwrite each other.
    """
    import time
    from concurrent.futures import ThreadPoolExecutor

    from app.services.gemini import UsageLimitedGeminiClient
    from app.core.rate_limit import AiBudgetLimiter

    from app.services.audit import run_audit as _run_audit

    limiter = AiBudgetLimiter(8)

    def make_client(model: str) -> UsageLimitedGeminiClient:
        payload = ev._perfect_ai_payload(ev.load_fixtures()[0]["expected_fields"])

        def handler(request: httpx.Request, _payload=payload) -> httpx.Response:
            time.sleep(0.02)  # widen the interleaving window
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": json.dumps(_payload)}]}}]},
            )

        inner = GeminiClient(f"key-{model}", model=model, transport=httpx.MockTransport(handler))
        return UsageLimitedGeminiClient(inner, limiter, "test", 100, 1000)

    text = "Fictional KFS. Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenor: 24 months."

    def run_one(model: str):
        request = AuditRequest(source_label="eval:race", source_type="pasted_text", text=text)
        return _run_audit(request, client=make_client(model))

    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = [pool.submit(run_one, f"race-model-{i % 2}") for i in range(8)]
        outcomes = [f.result() for f in futures]
    for outcome in outcomes:
        assert outcome.telemetry is not None
        assert outcome.telemetry.inference is not None
        assert outcome.telemetry.inference.model_used in ("race-model-0", "race-model-1")


def test_live_stops_gracefully_on_429_without_further_calls() -> None:
    calls = {"n": 0}

    def counting(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        return httpx.Response(429, json={"error": {"message": "quota exhausted"}})

    client = GeminiClient("k", transport=httpx.MockTransport(counting), max_attempts=1)
    fixtures = ev.load_fixtures()
    result = ev.evaluate_live(fixtures, limit=5, client=client)
    summary = result["summary"]
    assert summary["availability"]["stopped_on_429"] is True
    assert summary["availability"]["attempted"] == 1
    assert summary["availability"]["skipped_quota"] == 4
    assert calls["n"] == 1  # no further quota spent after the 429
    assert result["per_fixture"][0]["failure_reason"] == "api_failure"
    assert all(r.get("skipped") == "quota_stop" for r in result["per_fixture"][1:])


def test_live_pacing_sleeps_between_calls() -> None:
    fixtures = ev.load_fixtures()[:2]
    payloads = [ev._perfect_ai_payload(f["expected_fields"]) for f in fixtures]

    def handler(request: httpx.Request) -> httpx.Response:
        payload = payloads.pop(0)
        return httpx.Response(
            200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]}
        )

    client = GeminiClient("k", transport=httpx.MockTransport(handler))
    with mock.patch.object(ev.time, "sleep") as slept:
        result = ev.evaluate_live(fixtures, limit=2, delay_s=1.5, client=client)
    assert slept.call_count == 1  # between the two calls, never before the first
    assert result["summary"]["availability"]["succeeded"] == 2


def test_replay_reproduces_production_merge_offline() -> None:
    fixtures = ev.load_fixtures()
    by_id = {f["id"]: f for f in fixtures}
    capture = [
        {"id": "clean-minimal", "raw": ev._perfect_ai_payload(by_id["clean-minimal"]["expected_fields"])},
        {"id": "missing-emi", "failure_reason": "timeout"},
        {"id": "tenure-unlabelled", "raw": {"fields": {}, "flags": "not-a-list"}},
    ]
    result = ev.evaluate_replay(fixtures, capture)
    summary = result["summary"]
    assert summary["availability"]["attempted"] == 3
    assert summary["availability"]["succeeded"] == 1
    assert summary["schema_validity_rate"] == round(1 / 3, 4)
    assert summary["availability"]["failures_by_reason"] == {"timeout": 1, "invalid_output": 1}
    # Same merge code as live: perfect raw input scores perfectly on every field.
    scored = [r for r in result["per_fixture"] if "raw_mismatches" in r]
    assert len(scored) == 1 and scored[0]["raw_mismatches"] == [] and scored[0]["final_mismatches"] == []
    assert summary["n_scored_for_accuracy"] == 1
    assert summary["raw_ai"]["n_scored"] == 9  # exact denominator: 1 fixture x 9 fields
