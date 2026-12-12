"""Local cold/warm latency benchmark for deterministic finance and audit orchestration.

No network, no API key, no live model. Run from backend/:
    .venv/bin/python scripts/benchmark_latency.py
"""

from __future__ import annotations

import json
import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.schemas.ingestion import AuditRequest
from app.services.audit import run_audit
from app.services.gemini import GeminiClient
from app.services.loan_math import calculate_loan
from app.services.survival_math import SurvivalInputs, calculate_survival


def percentile(values: list[float], fraction: float) -> float:
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, round(fraction * (len(ordered) - 1))))
    return ordered[index]


def measure(fn, iterations: int) -> dict[str, float]:
    times: list[float] = []
    for _ in range(iterations):
        start = time.perf_counter()
        fn()
        times.append((time.perf_counter() - start) * 1000)
    return {
        "median_ms": round(statistics.median(times), 3),
        "p95_ms": round(percentile(times, 0.95), 3),
        "max_ms": round(max(times), 3),
    }


def main() -> None:
    request = AuditRequest(
        source_label="benchmark",
        source_type="pasted_text",
        text=(
            "Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenure: 24 months. "
            "Processing fee: Rs.5,200. Validity: 3 working days."
        ),
    )
    client = GeminiClient(None)

    # Cold: first call after import.
    start = time.perf_counter()
    calculate_loan(100_000, 5_000, 24, 5_200)
    cold_finance = (time.perf_counter() - start) * 1000
    start = time.perf_counter()
    run_audit(request, client=client)
    cold_audit = (time.perf_counter() - start) * 1000

    report = {
        "cold_ms": {"finance": round(cold_finance, 3), "audit_no_ai": round(cold_audit, 3)},
        "warm": {
            "finance": measure(
                lambda: (
                    calculate_loan(100_000, 5_000, 24, 5_200),
                    calculate_survival(
                        SurvivalInputs(
                            salary=40_000,
                            expenses=24_000,
                            existing_emis=3_000,
                            new_emi=5_000,
                        )
                    ),
                ),
                200,
            ),
            "audit_no_ai": measure(lambda: run_audit(request, client=client), 20),
        },
        "method": "time.perf_counter; cold = first call after import; warm = repeated calls in-process",
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
