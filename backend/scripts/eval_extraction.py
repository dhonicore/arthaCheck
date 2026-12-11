"""Offline-first extraction evaluation runner.

Modes (all use the existing services in app/services/audit.py, no prod changes):
  deterministic : run_audit() with no Gemini key. No network, no cost.
  mocked        : run_audit() with httpx.MockTransport returning a perfect-AI
                  output derived from the fixture expectations. Measures the
                  guardrailed pipeline ceiling; the raw mocked score is the
                  harness ceiling and must never be reported as model accuracy.
  live          : opt-in, bounded, synthetic fixtures only. One generate_audit()
                  call per fixture; raw AI output is scored separately from the
                  merged final so fallback extraction is never counted as a
                  Gemini success.

Usage:
  python scripts/eval_extraction.py --mode deterministic
  python scripts/eval_extraction.py --mode mocked
  GEMINI_API_KEY=... python scripts/eval_extraction.py --mode live --limit 5
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx

from app.schemas.ingestion import AuditRequest, GeminiAuditOutput
from app.services.audit import (
    _deterministic_fields,
    _grounded_in_quote,
    _merge_gemini_fields,
    _reconcile_deductions,
    _semantic_flags,
    _value_supported,
    run_audit,
)
from app.services.gemini import GeminiClient, GeminiUnavailable
from app.services.llm_excerpt import build_llm_excerpt
from app.services.pii import scrub_pii
from app.services.regulatory import deterministic_flags, merge_flags

FIELDS = (
    "principal",
    "emi",
    "tenure",
    "deductions",
    "processing_fee",
    "bundled_insurance",
    "stamp_duty",
    "other_charges",
    "advertised_rate",
)

FIXTURES_PATH = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "extraction_golden.json"


def load_fixtures(path: Path = FIXTURES_PATH) -> list[dict]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    return payload["fixtures"]


def values_match(predicted, expected) -> bool:
    if predicted is None and expected is None:
        return True
    if predicted is None or expected is None:
        return False
    try:
        return abs(float(predicted) - float(expected)) < 0.011
    except (TypeError, ValueError):
        return False


def _perfect_ai_payload(expected: dict) -> dict:
    """Harness ceiling: schema-valid AI output stating the fixture expectations.

    Quotes embed the expected number so they are grounded by construction.
    This measures what the merge/guardrail layer does with a perfect model;
    it says nothing about any real model's accuracy.
    """
    fields = {}
    for name in FIELDS:
        value = expected.get(name)
        if value is None:
            fields[name] = {"value": None, "confidence": "verify", "quote": None, "page": None}
        else:
            fields[name] = {
                "value": value,
                "confidence": "high",
                "quote": f"{name.replace('_', ' ')} {value}",
                "page": 1,
            }
    return {"fields": fields, "flags": []}


def _field_values(bundle) -> dict:
    return {name: getattr(bundle, name).value for name in FIELDS}


def _field_sources(bundle) -> dict:
    return {name: getattr(bundle, name).source for name in FIELDS}


def _any_supported(value, source) -> bool:
    """Support check across both source kinds: merged FieldSources (verbatim
    or derived evidence) and raw model outputs (quote grounding only)."""
    if value is None:
        return True
    if source is None:
        return False
    if hasattr(source, "derivation"):
        return _value_supported(value, source)
    return _grounded_in_quote(value, getattr(source, "quote", None))


def _percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, int(round((pct / 100) * (len(ordered) - 1)))))
    return ordered[index]


def score_predictions(predictions: list[dict], sources_list: list[dict], fixtures: list[dict]) -> dict:
    """Value-level scores with exact denominators.

    Fallback values in `predictions` are pipeline output. Callers must keep
    raw-AI predictions separate from merged predictions so a fallback is
    never counted as a model success. A derived total counts as supported
    only when its component evidence reconstructs it.
    """
    scored = len(FIELDS) * len(fixtures)
    correct = unsupported = tp = fp = fn = 0
    n_expected_present = n_predicted_present = n_expected_missing = 0
    per_field: dict[str, dict[str, int]] = {n: {"correct": 0, "total": 0} for n in FIELDS}
    for predicted, sources, fixture in zip(predictions, sources_list, fixtures):
        expected = fixture["expected_fields"]
        for name in FIELDS:
            pred, exp = predicted[name], expected.get(name)
            ok = values_match(pred, exp)
            per_field[name]["total"] += 1
            if ok:
                correct += 1
                per_field[name]["correct"] += 1
            if exp is not None:
                n_expected_present += 1
            else:
                n_expected_missing += 1
            if pred is not None and exp is not None and ok:
                tp += 1
            elif pred is not None and (exp is None or not ok):
                fp += 1
            elif pred is None and exp is not None:
                fn += 1
            if pred is not None:
                n_predicted_present += 1
                if not _any_supported(pred, sources[name]):
                    unsupported += 1
    precision = tp / (tp + fp) if (tp + fp) else 1.0
    recall = tp / (tp + fn) if (tp + fn) else 1.0
    return {
        "n_scored": scored,
        "n_expected_present": n_expected_present,
        "n_expected_missing": n_expected_missing,
        "n_predicted_present": n_predicted_present,
        "field_accuracy": round(correct / scored, 4) if scored else 1.0,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "missing_field_rate": round(fn / scored, 4) if scored else 0.0,
        "unsupported_value_count": unsupported,
        "unsupported_value_rate": round(unsupported / n_predicted_present, 4) if n_predicted_present else 0.0,
        "per_field_accuracy": {n: round(v["correct"] / v["total"], 4) for n, v in per_field.items()},
    }


def score_flags(flag_lists: list[list[str]], fixtures: list[dict]) -> dict:
    tp = fp = fn = 0
    bad = 0
    n_expected = n_predicted = 0
    for predicted, fixture in zip(flag_lists, fixtures):
        exp = set(fixture.get("expected_flags", []))
        got = set(predicted)
        n_expected += len(exp)
        n_predicted += len(got)
        tp += len(got & exp)
        fp += len(got - exp)
        fn += len(exp - got)
        if got != exp:
            bad += 1
    precision = tp / (tp + fp) if (tp + fp) else 1.0
    recall = tp / (tp + fn) if (tp + fn) else 1.0
    return {
        "n_expected": n_expected,
        "n_predicted": n_predicted,
        "flag_precision": round(precision, 4),
        "flag_recall": round(recall, 4),
        "fixtures_with_flag_mismatch": bad,
    }


def evaluate_deterministic(fixtures: list[dict]) -> dict:
    predictions, sources_list, flag_lists, rows, latencies = [], [], [], [], []
    for fixture in fixtures:
        request = AuditRequest(
            source_label=f"eval:{fixture['id']}", source_type="pasted_text", text=fixture["text"]
        )
        started = time.perf_counter()
        outcome = run_audit(request, client=GeminiClient(None))
        elapsed_ms = (time.perf_counter() - started) * 1000
        latencies.append(elapsed_ms)
        predicted = _field_values(outcome.response.fields)
        sources = _field_sources(outcome.response.fields)
        flags = sorted({f.family for f in outcome.response.flags})
        predictions.append(predicted)
        sources_list.append(sources)
        flag_lists.append(flags)
        expected = fixture["expected_fields"]
        rows.append(
            {
                "id": fixture["id"],
                "category": fixture.get("category"),
                "latency_ms": round(elapsed_ms, 1),
                "field_mismatches": [n for n in FIELDS if not values_match(predicted[n], expected.get(n))],
                "unsupported_values": [
                    n for n in FIELDS if predicted[n] is not None and not _value_supported(predicted[n], sources[n])
                ],
                "predicted_flags": flags,
                "flag_mismatch": sorted(set(flags) ^ set(fixture.get("expected_flags", []))),
                "ai_status": outcome.response.ai_status,
            }
        )
    field_scores = score_predictions(predictions, sources_list, fixtures)
    summary = {
        "fixtures": len(fixtures),
        **field_scores,
        **score_flags(flag_lists, fixtures),
        "schema_validity_rate": 1.0,
        "latency_ms_p50": round(_percentile(latencies, 50), 1),
        "latency_ms_p95": round(_percentile(latencies, 95), 1),
    }
    return {"summary": summary, "per_fixture": rows}


def evaluate_mocked(fixtures: list[dict]) -> dict:
    predictions, sources_list, rows, latencies = [], [], [], []
    sent = 0
    for fixture in fixtures:
        payload = _perfect_ai_payload(fixture["expected_fields"])
        calls: list[httpx.Request] = []

        def handler(request: httpx.Request, _payload=payload) -> httpx.Response:
            calls.append(request)
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": json.dumps(_payload)}]}}]},
            )

        client = GeminiClient("eval-harness-key", transport=httpx.MockTransport(handler))
        request = AuditRequest(
            source_label=f"eval:{fixture['id']}", source_type="pasted_text", text=fixture["text"]
        )
        started = time.perf_counter()
        outcome = run_audit(request, client=client)
        elapsed_ms = (time.perf_counter() - started) * 1000
        latencies.append(elapsed_ms)
        predicted = _field_values(outcome.response.fields)
        sources = _field_sources(outcome.response.fields)
        predictions.append(predicted)
        sources_list.append(sources)
        expected = fixture["expected_fields"]
        excerpt_sent = bool(calls)
        sent += int(excerpt_sent)
        rows.append(
            {
                "id": fixture["id"],
                "category": fixture.get("category"),
                "latency_ms": round(elapsed_ms, 1),
                # Raw mocked output equals expectations by construction; the
                # harness ceiling is recorded here and never as model accuracy.
                "raw_mocked_mismatches": [],
                "final_mismatches": [n for n in FIELDS if not values_match(predicted[n], expected.get(n))],
                # A fixture with no allowlisted financial/clause line is
                # intentionally not sent to the model. The row records that
                # skip instead of pretending a semantic call happened.
                "excerpt_sent": excerpt_sent,
                "ai_status": outcome.response.ai_status,
            }
        )
    field_scores = score_predictions(predictions, sources_list, fixtures)
    summary = {
        "fixtures": len(fixtures),
        "excerpts_sent": sent,
        "excerpts_skipped_no_allowlisted_content": len(fixtures) - sent,
        "raw_mocked_note": "harness ceiling 1.0 by construction (perfect mock); not a model claim",
        **field_scores,
        "schema_validity_rate": 1.0,
        "latency_ms_p50": round(_percentile(latencies, 50), 1),
        "latency_ms_p95": round(_percentile(latencies, 95), 1),
    }
    return {"summary": summary, "per_fixture": rows}


def _final_from_raw(raw: GeminiAuditOutput, scrubbed_text: str) -> tuple[dict, dict, list[str], list[str]]:
    """Production merge path for one captured AI response.

    Live scoring and replay share this exact code so replayed numbers
    reproduce production behaviour instead of reimplementing it.
    Returns (final_values, final_sources, merged_flag_families, semantic_flag_families).
    """
    base = _deterministic_fields(scrubbed_text, (), "pasted_text")
    merged_bundle, _, _ = _merge_gemini_fields(base, raw, (), "pasted_text")
    merged = _reconcile_deductions(merged_bundle, scrubbed_text)
    det = deterministic_flags(
        scrubbed_text,
        (),
        principal=int(merged.principal.value or 0),
        emi=int(merged.emi.value or 0),
    )
    semantic, _, _ = _semantic_flags(raw, (), "pasted_text")
    return (
        _field_values(merged),
        _field_sources(merged),
        sorted({f.family for f in merge_flags(det, semantic)}),
        sorted({f.family for f in semantic}),
    )


def evaluate_live(
    fixtures: list[dict],
    limit: int,
    delay_s: float = 0.0,
    client: GeminiClient | None = None,
    capture: list[dict] | None = None,
) -> dict:
    """Opt-in live scoring. Bounded, synthetic fixtures only.

    `client` injection exists so tests can exercise pacing and 429 handling
    with a mock transport — no network, no quota. `capture` collects the raw
    AI payloads (or failure reasons) for later offline replay.
    """
    if client is None:
        from app.core.config import get_settings

        settings = get_settings()
        if not settings.gemini_configured:
            return {"summary": {"skipped": True, "reason": "GEMINI_API_KEY is not configured"}, "per_fixture": []}
        model_default = settings.gemini_model
        client = GeminiClient(
            settings.gemini_api_key,
            model=settings.gemini_model,
            timeout=settings.gemini_timeout_seconds,
            max_attempts=settings.gemini_max_attempts,
            total_timeout=settings.gemini_total_timeout_seconds,
        )
    else:
        model_default = client.model
    selected = fixtures[: max(1, min(limit, len(fixtures)))]
    raw_predictions, raw_sources_list, final_predictions, final_sources_list = [], [], [], []
    raw_flags, final_flags, rows, latencies = [], [], [], []
    attempted = succeeded = 0
    stopped_on_429 = False
    skipped_quota = 0
    skipped_no_excerpt = 0
    failures: dict[str, int] = {}
    for position, fixture in enumerate(selected):
        if delay_s > 0 and position > 0:
            time.sleep(delay_s)
        scrubbed = scrub_pii(fixture["text"])
        assert "ABCDE1234F" not in scrubbed.text
        excerpt = build_llm_excerpt(scrubbed.text)
        if not excerpt:
            # Same gate as production: no allowlisted content means no call.
            skipped_no_excerpt += 1
            rows.append({"id": fixture["id"], "skipped": "no_allowlisted_content"})
            continue
        expected = fixture["expected_fields"]
        started = time.perf_counter()
        try:
            raw = client.generate_audit(excerpt)
            elapsed_ms = (time.perf_counter() - started) * 1000
            attempted += 1
            succeeded += 1
            if capture is not None:
                capture.append({"id": fixture["id"], "raw": raw.model_dump(mode="json")})
            raw_values = {n: (raw.fields[n].value if n in raw.fields else None) for n in FIELDS}
            raw_sources = {n: (raw.fields[n] if n in raw.fields else None) for n in FIELDS}
            final_values, final_sources, merged_flag_families, raw_flag_families = _final_from_raw(
                raw, excerpt
            )
            raw_predictions.append(raw_values)
            raw_sources_list.append(raw_sources)
            final_predictions.append(final_values)
            final_sources_list.append(final_sources)
            raw_flags.append(raw_flag_families)
            final_flags.append(merged_flag_families)
            rows.append(
                {
                    "id": fixture["id"],
                    "latency_ms": round(elapsed_ms, 1),
                    "model": client.used_model,
                    "raw_mismatches": [n for n in FIELDS if not values_match(raw_values[n], expected.get(n))],
                    "raw_unsupported": [
                        n for n in FIELDS if raw_values[n] is not None and not _any_supported(raw_values[n], raw_sources[n])
                    ],
                    "final_mismatches": [n for n in FIELDS if not values_match(final_values[n], expected.get(n))],
                    "final_unsupported": [
                        n for n in FIELDS if final_values[n] is not None and not _value_supported(final_values[n], final_sources[n])
                    ],
                    "predicted_flags": merged_flag_families,
                    "flag_mismatch": sorted(set(merged_flag_families) ^ set(fixture.get("expected_flags", []))),
                }
            )
            latencies.append(elapsed_ms)
        except GeminiUnavailable as failure:
            elapsed_ms = (time.perf_counter() - started) * 1000
            latencies.append(elapsed_ms)
            attempted += 1
            failures[failure.reason] = failures.get(failure.reason, 0) + 1
            if capture is not None:
                capture.append({"id": fixture["id"], "failure_reason": failure.reason})
            rows.append({"id": fixture["id"], "latency_ms": round(elapsed_ms, 1), "failure_reason": failure.reason})
            if failure.reason == "api_failure" and failure.status_code == 429:
                # Quota exhausted: stop gracefully instead of burning the
                # remaining budget on calls that will all fail.
                stopped_on_429 = True
                for skipped in selected[position + 1 :]:
                    skipped_quota += 1
                    rows.append({"id": skipped["id"], "skipped": "quota_stop"})
                break
    availability = {
        "selected": len(selected),
        "attempted": attempted,
        "succeeded": succeeded,
        "failed": attempted - succeeded,
        "skipped_quota": skipped_quota,
        "skipped_no_allowlisted_content": skipped_no_excerpt,
        "stopped_on_429": stopped_on_429,
        "failures_by_reason": failures,
    }
    scored = len(raw_predictions)
    summary = {
        "availability": availability,
        # Schema validity is measured over attempted calls only — skipped
        # fixtures never reached the model and are not counted either way.
        "schema_validity_rate": round(succeeded / attempted, 4) if attempted else 1.0,
        "n_scored_for_accuracy": scored,
        "model_default": model_default,
        "latency_ms_p50": round(_percentile(latencies, 50), 1),
        "latency_ms_p95": round(_percentile(latencies, 95), 1),
    }
    if raw_predictions:
        sub = [f for f, r in zip(selected, rows) if "raw_mismatches" in r]
        summary["raw_ai"] = score_predictions(raw_predictions, raw_sources_list, sub)
        summary["raw_ai_flags"] = score_flags(raw_flags, sub)
        summary["final_guarded"] = score_predictions(final_predictions, final_sources_list, sub)
        summary["final_guarded_flags"] = score_flags(final_flags, sub)
    return {"summary": summary, "per_fixture": rows}


def evaluate_replay(fixtures: list[dict], capture: list[dict]) -> dict:
    """Offline replay of captured AI responses through the production merge path.

    Each capture entry is {"id", "raw" | "failure_reason"}. Raw payloads are
    re-validated with the strict schema, so replay also re-measures schema
    validity without spending quota. `raw` entries that fail validation count
    as schema-invalid, exactly as a live malformed response would.
    """
    by_id = {f["id"]: f for f in fixtures}
    raw_predictions, raw_sources_list, final_predictions, final_sources_list = [], [], [], []
    raw_flags, final_flags, rows, latencies = [], [], [], []
    attempted = succeeded = 0
    failures: dict[str, int] = {}
    scored_fixtures: list[dict] = []
    for entry in capture:
        fixture = by_id.get(entry.get("id"))
        if fixture is None:
            continue
        expected = fixture["expected_fields"]
        if "raw" not in entry or entry["raw"] is None:
            attempted += 1
            reason = entry.get("failure_reason", "api_failure")
            failures[reason] = failures.get(reason, 0) + 1
            rows.append({"id": fixture["id"], "failure_reason": reason})
            continue
        started = time.perf_counter()
        try:
            raw = GeminiAuditOutput.model_validate(entry["raw"])
        except Exception:
            attempted += 1
            failures["invalid_output"] = failures.get("invalid_output", 0) + 1
            rows.append({"id": fixture["id"], "failure_reason": "invalid_output"})
            continue
        elapsed_ms = (time.perf_counter() - started) * 1000
        latencies.append(elapsed_ms)
        attempted += 1
        succeeded += 1
        scrubbed = scrub_pii(fixture["text"]).text
        # Ground exactly what production would have transmitted.
        text_for_grounding = build_llm_excerpt(scrubbed)
        raw_values = {n: (raw.fields[n].value if n in raw.fields else None) for n in FIELDS}
        raw_sources = {n: (raw.fields[n] if n in raw.fields else None) for n in FIELDS}
        final_values, final_sources, merged_flag_families, raw_flag_families = _final_from_raw(
            raw, text_for_grounding
        )
        raw_predictions.append(raw_values)
        raw_sources_list.append(raw_sources)
        final_predictions.append(final_values)
        final_sources_list.append(final_sources)
        raw_flags.append(raw_flag_families)
        final_flags.append(merged_flag_families)
        scored_fixtures.append(fixture)
        rows.append(
            {
                "id": fixture["id"],
                "latency_ms": round(elapsed_ms, 1),
                "raw_mismatches": [n for n in FIELDS if not values_match(raw_values[n], expected.get(n))],
                "raw_unsupported": [
                    n for n in FIELDS if raw_values[n] is not None and not _any_supported(raw_values[n], raw_sources[n])
                ],
                "final_mismatches": [n for n in FIELDS if not values_match(final_values[n], expected.get(n))],
                "final_unsupported": [
                    n for n in FIELDS if final_values[n] is not None and not _value_supported(final_values[n], final_sources[n])
                ],
                "predicted_flags": merged_flag_families,
                "flag_mismatch": sorted(set(merged_flag_families) ^ set(fixture.get("expected_flags", []))),
            }
        )
    summary: dict = {
        "availability": {
            "captured": len(capture),
            "attempted": attempted,
            "succeeded": succeeded,
            "failed": attempted - succeeded,
            "failures_by_reason": failures,
        },
        "schema_validity_rate": round(succeeded / attempted, 4) if attempted else 1.0,
        "n_scored_for_accuracy": len(raw_predictions),
        "latency_ms_p50": round(_percentile(latencies, 50), 1),
        "latency_ms_p95": round(_percentile(latencies, 95), 1),
    }
    if raw_predictions:
        summary["raw_ai"] = score_predictions(raw_predictions, raw_sources_list, scored_fixtures)
        summary["raw_ai_flags"] = score_flags(raw_flags, scored_fixtures)
        summary["final_guarded"] = score_predictions(final_predictions, final_sources_list, scored_fixtures)
        summary["final_guarded_flags"] = score_flags(final_flags, scored_fixtures)
    return {"summary": summary, "per_fixture": rows}


def main() -> None:
    parser = argparse.ArgumentParser(description="ArthaCheck extraction evaluation (offline-first).")
    parser.add_argument("--mode", choices=["deterministic", "mocked", "live", "replay"], default="deterministic")
    parser.add_argument("--limit", type=int, default=5, help="live-mode fixture cap (bounded cost)")
    parser.add_argument("--delay-seconds", type=float, default=0.0, help="pause between live calls to protect quota")
    parser.add_argument("--capture-out", type=str, default=None, help="live mode: save raw AI payloads for offline replay")
    parser.add_argument("--capture", type=str, default=None, help="replay mode: capture file from a previous live run")
    parser.add_argument("--json-out", type=str, default=None)
    parser.add_argument("--fixtures", type=str, default=str(FIXTURES_PATH))
    args = parser.parse_args()

    fixtures = load_fixtures(Path(args.fixtures))
    if args.mode == "deterministic":
        result = evaluate_deterministic(fixtures)
    elif args.mode == "mocked":
        result = evaluate_mocked(fixtures)
    elif args.mode == "replay":
        if not args.capture:
            raise SystemExit("--mode replay requires --capture CAPTURE.json")
        capture = json.loads(Path(args.capture).read_text(encoding="utf-8"))
        result = evaluate_replay(fixtures, capture)
    else:
        capture: list[dict] | None = [] if args.capture_out else None
        result = evaluate_live(fixtures, args.limit, delay_s=args.delay_seconds, capture=capture)
        if args.capture_out and capture is not None:
            Path(args.capture_out).write_text(json.dumps(capture, indent=2), encoding="utf-8")

    report = {"mode": args.mode, **result}
    print(json.dumps(report, indent=2))
    if args.json_out:
        Path(args.json_out).write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
