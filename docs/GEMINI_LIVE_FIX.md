# Gemini live verification — diagnosis and fix (2026-11-26)

No API key value is recorded in this document or in Git. Only model names and sanitized error text are shown.

## Evidence of configuration and key validity

- `backend/.env` was found and loaded: `settings.gemini_configured = True`; key length 53 (value not logged).
- `GET https://generativelanguage.googleapis.com/v1beta/models?key=…` returned **HTTP 200**, proving the key is valid.
- The key exposes `models/gemini-2.5-flash`, `models/gemini-2.5-pro`, `models/gemini-3.5-flash`, `models/gemini-3.8-flash` and others with `generateContent` support.

## Root causes

1. **Retired model (HTTP 404):** `POST .../models/gemini-2.5-flash:generateContent` returned:
   `HTTP 404: This model models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.8-flash …`
2. **Unsupported schema key (HTTP 400):** Gemini's REST `generationConfig.responseSchema` rejected JSON-Schema-only `additionalProperties` fields at the root and nested objects.
3. **Alternative model load (HTTP 503):** `gemini-3.8-flash` was available but returned `This model is currently experiencing high demand`.
4. **Transient overload:** `gemini-3.5-flash` and `gemini-flash-latest` intermittently returned **HTTP 503** (`This model is currently experiencing high demand`) during the live retry.
5. **Verified working models:** `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` and `gemini-3-flash-preview` returned **HTTP 200** with the cleaned structured JSON schema and schema-valid responses.

## Fix

- `backend/app/core/config.py` and `backend/.env.example`: default `GEMINI_MODEL=gemini-3.5-flash`; local `backend/.env` updated to the same value.
- `backend/app/services/gemini.py`: `_gemini_schema()` recursively removes `additionalProperties` before sending `responseSchema`; `GeminiUnavailable` now carries the HTTP status and a sanitized error detail; the client retries on HTTP 404/503/timeouts across `gemini-3.5-flash` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-3-flash-preview` and records the model actually used. Malformed output is never retried or simulated.
- `backend/scripts/verify_gemini_live.py`: reports sanitized HTTP detail/status on failure.
- `backend/tests/test_m8_api.py`: contract tests now force an empty key, so a locally configured key cannot make them call the live API; added a schema-cleaning regression test.

The endpoint URL and authentication method were correct; no SDK replacement was needed.

## Live result

```json
{"status": "PASS", "model": "gemini-3.5-flash-lite", "fields_returned": ["advertised_rate", "bundled_insurance", "deductions", "emi", "other_charges", "principal", "processing_fee", "stamp_duty", "tenure"], "semantic_flags": 4, "pii_sent": false}
```

The synthetic document includes insurance, penal-interest and cooling-off clauses; the live model returned four semantic flags. `pii_sent: false` records what that script asserted about the request body — it is **not** proof that every identifier was removed, because pattern-based redaction cannot guarantee completeness.

Command: `cd backend && .venv/bin/python scripts/verify_gemini_live.py` (real API, synthetic fictional KFS text). No key value was printed.
