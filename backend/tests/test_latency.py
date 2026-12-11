"""P4 deterministic local latency gate (no network, no live model)."""

from __future__ import annotations

import time

from app.schemas.ingestion import AuditRequest
from app.services.audit import run_audit
from app.services.gemini import GeminiClient
from app.services.loan_math import calculate_loan
from app.services.survival_math import SurvivalInputs, calculate_survival


def test_finance_and_audit_orchestration_stay_fast() -> None:
    start = time.perf_counter()
    for _ in range(200):
        calculate_loan(100_000, 5_000, 24, 5_200)
        calculate_survival(
            SurvivalInputs(salary=40_000, expenses=24_000, existing_emis=3_000, new_emi=5_000)
        )
    finance_seconds = time.perf_counter() - start
    assert finance_seconds < 2.0, f"finance loop took {finance_seconds:.3f}s"

    request = AuditRequest(
        source_label="latency",
        source_type="pasted_text",
        text=(
            "Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenure: 24 months. "
            "Processing fee: Rs.5,200. Validity: 3 working days."
        ),
    )
    start = time.perf_counter()
    for _ in range(10):
        run_audit(request, client=GeminiClient(None))
    audit_seconds = time.perf_counter() - start
    assert audit_seconds < 5.0, f"audit loop took {audit_seconds:.3f}s"
