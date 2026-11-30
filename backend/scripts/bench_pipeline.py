"""Repeatable local pipeline benchmark (no network, no key, no quota).

Measures per-stage timings from PipelineTelemetry plus wall-clock totals,
across every golden fixture x N reps, with mocked perfect-AI inference:
  python scripts/bench_pipeline.py --reps 20
  python scripts/bench_pipeline.py --reps 20 --json-out /tmp/bench.json

Stages: scrub, extract (pdf_bytes only; 0 for text path), deterministic
(regex + checks + flags), ai (mocked transport), merge (merge + reconcile +
semantic flags + OCR attach). Use --pdf to also exercise the digital-PDF
extraction path with the committed sample KFS.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx

from app.schemas.ingestion import AuditRequest
from app.services.audit import run_audit
from app.services.gemini import GeminiClient

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND / "scripts"))
import eval_extraction as ev


def _percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, max(0, int(round((pct / 100) * (len(ordered) - 1)))))]


def _mock_client(payload: dict) -> GeminiClient:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]},
        )

    return GeminiClient("bench-key", transport=httpx.MockTransport(handler))


def main() -> None:
    parser = argparse.ArgumentParser(description="ArthaCheck pipeline benchmark (offline).")
    parser.add_argument("--reps", type=int, default=20)
    parser.add_argument("--limit", type=int, default=0, help="0 = all fixtures")
    parser.add_argument("--pdf", type=str, default=None, help="digital-PDF path for extract-stage timing")
    parser.add_argument("--json-out", type=str, default=None)
    args = parser.parse_args()

    fixtures = ev.load_fixtures()
    if args.limit:
        fixtures = fixtures[: args.limit]
    pdf_bytes = Path(args.pdf).read_bytes() if args.pdf else None

    stages: dict[str, list[float]] = {
        "scrub_ms": [], "extract_ms": [], "deterministic_ms": [], "ai_ms": [], "merge_ms": [], "wall_ms": [],
    }
    for _ in range(max(1, args.reps)):
        for fixture in fixtures:
            payload = ev._perfect_ai_payload(fixture["expected_fields"])
            request = AuditRequest(source_label="bench", source_type="pasted_text", text=fixture["text"])
            started = time.perf_counter()
            outcome = run_audit(request, client=_mock_client(payload), pdf_bytes=pdf_bytes)
            stages["wall_ms"].append((time.perf_counter() - started) * 1000)
            assert outcome.telemetry is not None
            for key in ("scrub_ms", "extract_ms", "deterministic_ms", "ai_ms", "merge_ms"):
                stages[key].append(getattr(outcome.telemetry, key))

    summary = {
        "fixtures": len(fixtures),
        "reps": args.reps,
        "pdf": bool(pdf_bytes),
        "n": len(stages["wall_ms"]),
        **{f"{k}_p50": round(_percentile(v, 50), 3) for k, v in stages.items()},
        **{f"{k}_p95": round(_percentile(v, 95), 3) for k, v in stages.items()},
    }
    print(json.dumps(summary, indent=2))
    if args.json_out:
        Path(args.json_out).write_text(json.dumps(summary, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
