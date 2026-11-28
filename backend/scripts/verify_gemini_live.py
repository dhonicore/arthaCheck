"""Opt-in live Gemini verification. Never runs or simulates without a key.

Usage: GEMINI_API_KEY=... .venv/bin/python scripts/verify_gemini_live.py
No key in Git, no key printed, no document contents logged.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import get_settings
from app.services.gemini import GeminiClient, GeminiUnavailable
from app.services.pii import scrub_pii

SAMPLE = (
    "Fictional KFS. Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. "
    "Tenure: 24 months. Processing fee: Rs.5,200. "
    "Insurance: Optional credit-life insurance of Rs.4,800 is added to the loan amount. "
    "Penal interest of 2% will be added to the rate on an overdue EMI. "
    "This loan cannot be cancelled during the cooling-off period. "
    "Validity: 2 working days. PAN: ABCDE1234F"
)


def main() -> None:
    settings = get_settings()
    if not settings.gemini_configured:
        print(json.dumps({"status": "SKIPPED", "reason": "GEMINI_API_KEY is not configured"}))
        return

    sanitized = scrub_pii(SAMPLE)
    if "ABCDE1234F" in sanitized.text:
        print(json.dumps({"status": "FAIL", "reason": "local PII scrub failed"}))
        raise SystemExit(1)

    client = GeminiClient(
        settings.gemini_api_key,
        model=settings.gemini_model,
        timeout=settings.gemini_timeout_seconds,
        max_attempts=settings.gemini_max_attempts,
        total_timeout=settings.gemini_total_timeout_seconds,
    )
    try:
        output = client.generate_audit(sanitized.text)
    except GeminiUnavailable as failure:
        report = {"status": "FAIL", "reason": failure.reason}
        # Detail is sanitised inside GeminiClient (the key is replaced).
        if failure.detail:
            report["detail"] = failure.detail
        if failure.status_code is not None:
            report["http_status"] = failure.status_code
        print(json.dumps(report))
        raise SystemExit(1)

    result = {
        "status": "PASS",
        "model": client.used_model or settings.gemini_model,
        "fields_returned": sorted(output.fields),
        "semantic_flags": len(output.flags),
        "pii_sent": "ABCDE1234F" in sanitized.text,
    }
    print(json.dumps(result))


if __name__ == "__main__":
    main()
