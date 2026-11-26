# Environment configuration — ArthaCheck V2

No secret is committed. Copy the examples locally and fill values only in ignored `.env` files.

## Backend (`backend/.env`, from `backend/.env.example`)

| Variable | Default | Purpose | Missing behaviour |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | unset | Gemini 2.5 Flash structured-output extraction and semantic RBI audit | `ai_status: semantic_unavailable`; deterministic checks still run; **no simulated AI result**. `scripts/verify_gemini_live.py` reports `SKIPPED`. |
| `GEMINI_MODEL` | `gemini-3.5-flash` | Preferred model; client retries 404/503/timeouts with `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3-flash-preview` | Missing/unavailable models are reported, never simulated |
| `GEMINI_TIMEOUT_SECONDS` | `12` | Request timeout | Timeout is reported as `semantic_failed`, never retried with fake data |
| `SUPABASE_URL`, `SUPABASE_KEY` | unset | Optional anonymized benchmarks / scheme rules / expiring snapshots | `/api/data/status` reports `supabase_configured: false`; writes return HTTP 503 |
| `CORS_ORIGINS` | `http://localhost:3000`, `http://localhost:5173` | Allowed browser origins | n/a |
| `MAX_UPLOAD_BYTES` | `10485760` | Upload limit | Files over 10 MB are rejected client- and server-side |
| `APP_NAME`, `API_PREFIX`, `ENVIRONMENT` | defaults | FastAPI metadata/routing | n/a |

Apply `backend/supabase/migrations/0001_v2_schema.sql` after configuring Supabase. The schema contains only `benchmark_anonymous` (coarse buckets), `scheme_rule` (four sourced rules) and `session_snapshot` (already-sanitized JSON with `expires_at`). Raw uploads are never stored.

## Frontend (`web/.env`, from `web/.env.example`)

| Variable | Default | Purpose | Missing behaviour |
| :--- | :--- | :--- | :--- |
| `BACKEND_API_URL` | `http://localhost:8000` | Next.js rewrite target for `/api/backend/*` | Rewrite still points to localhost:8000 |
| `NEXT_PUBLIC_FINANCE_FALLBACK` | `true` | Allows the labelled local TS engine when FastAPI is unreachable | Set `false` to show `Calculation unavailable` instead |
| `NEXT_PUBLIC_TTS_ENDPOINT` | unset | Optional hosted TTS proxy (Bhashini/Sarvam/Edge TTS) | Device speech synthesis, labelled as such; transcript always shown |

Nothing in `web/.env` may contain an API key — all model credentials stay server-side.

## Running both services

```bash
cd backend && .venv/bin/python -m uvicorn app.main:app --reload --port 8000
cd web && npm run dev
```

Check health at `http://localhost:8000/api/health` and `http://localhost:3000/api/backend/health`.
