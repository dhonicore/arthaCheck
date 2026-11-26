# Environment configuration — ArthaCheck V2

No secret is committed. Copy the examples locally and fill values only in ignored `.env` files. Production values are set in the Render/Vercel dashboards (see `docs/DEPLOYMENT.md`).

## Backend (`backend/.env`, from `backend/.env.example`)

| Variable | Default | Purpose | Missing behaviour |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | unset | Gemini structured-output extraction and semantic RBI audit | `ai_status: semantic_unavailable`; deterministic checks still run; **no simulated AI result**. `scripts/verify_gemini_live.py` reports `SKIPPED`. |
| `GEMINI_MODEL` | `gemini-3.5-flash` | Preferred model; client retries 404/503/timeouts with `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3-flash-preview` | Missing/unavailable models are reported, never simulated |
| `GEMINI_TIMEOUT_SECONDS` | `12` | Request timeout | Timeout is reported as `semantic_failed`, never retried with fake data |
| `SUPABASE_URL` | unset | Supabase project URL | `/api/data/status` reports `supabase_configured: false`; writes return HTTP 503 |
| `SUPABASE_SERVICE_ROLE_KEY` | unset | **Server-side secret** used for all Supabase writes after RLS hardening | Required in production when `SUPABASE_URL` is set; startup fails fast with a message naming the variable (value never printed) |
| `SUPABASE_KEY` | unset | Legacy publishable key, local development only | Read-only once RLS is applied; production writes are denied by RLS |
| `CORS_ORIGINS` | `http://localhost:3000`, `http://localhost:5173` | Allowed browser origins (JSON array) | In production (`ENVIRONMENT=production`) local origins are rejected at startup and at least one origin is required |
| `MAX_UPLOAD_BYTES` | `10485760` | Per-file upload limit; request bodies are capped at `2 × this + 64 KiB` | Files over 10 MB are rejected client- and server-side; oversized bodies get HTTP 413 before parsing |
| `ENVIRONMENT` | `dev` | `production` activates the fail-fast checks above | n/a |
| `AUDIT_RATE_LIMIT_PER_MINUTE` | `30` | Sliding window per client IP on `/audit` and `/audit/confirm` | HTTP 429 with `Retry-After: 60` |
| `DATA_WRITE_RATE_LIMIT_PER_MINUTE` | `120` | Sliding window per client IP on data write/cleanup routes | HTTP 429 with `Retry-After: 60` |
| `TRUST_PROXY_HEADERS` | `true` | Use `X-Forwarded-For` for client identity (Render is the only public ingress) | Falls back to the socket peer address |
| `APP_NAME`, `API_PREFIX` | defaults | FastAPI metadata/routing | n/a |
| `SNAPSHOT_TTL_MINUTES` | `60` | Session snapshot lifetime (1–1440 via API) | n/a |

Apply `backend/supabase/migrations/0001_v2_schema.sql` **then** `backend/supabase/migrations/0002_rls_hardening.sql`. The schema contains only `benchmark_anonymous` (coarse buckets), `scheme_rule` (four sourced rules) and `session_snapshot` (already-sanitized JSON with `expires_at`). Raw uploads are never stored. Migration 0002 enables RLS on all three tables, leaves only a public read policy on `scheme_rule`, revokes anon writes/reads on the private tables, and restricts the cleanup RPC to `service_role`.

The in-process rate limiter is per instance. If the Render service is scaled beyond one instance, replace it with a shared store (e.g. Render Key Value) before relying on it as a hard cap.

## Frontend (`web/.env`, from `web/.env.example`)

| Variable | Default | Purpose | Missing behaviour |
| :--- | :--- | :--- | :--- |
| `BACKEND_API_URL` | `http://localhost:8000` (dev only) | Next.js rewrite target for `/api/backend/*` | On Vercel (`VERCEL=1`) a missing or non-HTTPS value fails the build instead of proxying to localhost |
| `NEXT_PUBLIC_FINANCE_FALLBACK` | `true` | Allows the labelled local TS engine when FastAPI is unreachable | Set `false` to show `Calculation unavailable` instead |
| `NEXT_PUBLIC_TTS_ENDPOINT` | unset | Optional hosted TTS proxy (Bhashini/Sarvam/Edge TTS) | Device speech synthesis, labelled as such; transcript always shown |

Nothing in `web/.env` may contain an API key — all model credentials stay server-side.

## Running both services locally

```bash
cd backend && .venv/bin/python -m uvicorn app.main:app --reload --port 8000
cd web && npm run dev
```

Check health at `http://localhost:8000/api/health` and `http://localhost:3000/api/backend/health`.
