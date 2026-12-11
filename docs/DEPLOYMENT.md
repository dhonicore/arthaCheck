# ArthaCheck 2.0 — production deployment guide

**Branch:** `rebuild/arthacheck-v2` · **Prepared:** 2026-11-26 · **Deployed:** 26 November 2026 · **Status:** live on Render and Vercel.

Frontend: Vercel (`web/`) · Backend: Render (`backend/`) · Data: Supabase/PostgreSQL · AI: Gemini 2.5/3.x Flash (server-side only).

This guide preserves the premium UI and existing features; it does not add features. It documents hardening added for hosting: RLS migration, server-side Supabase secret, per-IP limits, body-size cap, production CORS validation and a fail-fast Vercel rewrite.

## Deployment record (26 November 2026)

| Platform | Source | URL | Post-deploy check |
| :--- | :--- | :--- | :--- |
| Render | Root `render.yaml` blueprint, branch `rebuild/arthacheck-v2` | https://arthacheck-backend.onrender.com | `GET /api/health` reported passing |
| Vercel | Committed `web/` directory, `web/vercel.json` | `<your permanent production domain>` (exact placeholder supplied; no real domain was provided, so none is invented) | `GET /api/backend/health` reported passing |

Both deployments and their health checks were reported as successful by the operator. This workspace did not independently re-check the live URLs; the placeholder above is not a verified hostname.

---

## 0. Preconditions (do these only when deployment is authorised)

1. Work on `rebuild/arthacheck-v2`. The Render blueprint pins this branch. Nothing is committed, pushed or deployed by this preparation.
2. Before Render can build, the branch containing `render.yaml`, `backend/requirements.txt` and `backend/supabase/migrations/0002_rls_hardening.sql` must be pushed (or the blueprint `branch:` changed after a merge to the agreed deployment branch).
3. Keep all keys out of Git. `.gitignore` already ignores `.env`, `.env.*` (except `*.env.example`), `*.key` and `*.pem`.

Local pre-flight (already run for this preparation; see §7):

```bash
cd backend && .venv/bin/python -m pytest
cd web && npm run typecheck && npm run lint && npm test && npm run build
cd backend && .venv/bin/python scripts/verify_gemini_live.py
```

---

## 1. Supabase — schema, RLS and keys

1. Open the Supabase project → **SQL Editor** → **New query**.
2. Paste the full contents of `backend/supabase/migrations/0001_v2_schema.sql` and run it. It creates `benchmark_anonymous`, `scheme_rule`, `session_snapshot` and `delete_expired_snapshots()`.
3. Create another query, paste `backend/supabase/migrations/0002_rls_hardening.sql` and run it. It is idempotent and:
   - enables RLS on all three tables;
   - drops legacy permissive policies on the two private tables;
   - revokes anon/authenticated access to the private tables;
   - leaves `scheme_rule` read-only public;
   - makes `delete_expired_snapshots()` `SECURITY DEFINER` and executable only by `service_role`.
4. Verify in the SQL Editor (expected: `true` for all three tables; exactly one policy, `"scheme rules are readable"`, on `scheme_rule`):

   ```sql
   select tablename, rowsecurity from pg_tables
     where schemaname = 'public'
       and tablename in ('benchmark_anonymous','scheme_rule','session_snapshot');

   select tablename, policyname, roles from pg_policies where schemaname = 'public';
   ```

5. **Project Settings → API**: copy the **Project URL**, the **publishable/anon key**, and the **service_role (secret) key**. Only the backend may hold the URL and service-role key. Never put the service-role key in Vercel, `web/.env`, a browser bundle, Git or a log.
6. Optional automatic cleanup: enable `pg_cron` in the dashboard, then run:

   ```sql
   select cron.schedule('arthacheck-snapshot-cleanup', '*/15 * * * *',
     $$select public.delete_expired_snapshots()$$);
   ```

   Without pg_cron, call `DELETE /api/data/snapshots/expired` on the backend on a schedule using a server-side credential.

**Live state verified (2026-11-26):** the project now exhibits the hardened state described by migration 0002. With the publishable key, `scheme_rule` is readable but anon `select`/`delete` on the private tables, anon `insert` into `scheme_rule` and anon execution of the cleanup RPC are all denied (`42501`). With the server-side service key, synthetic writes, readback and cleanup succeed (see §7). The app fails fast in production if `SUPABASE_URL` is set without that service key.

---

## 2. Gemini

1. Create/reuse a Gemini API key with `generateContent` access and restrict it to the Generative Language API only.
2. Set `GEMINI_MODEL=gemini-3.5-flash-lite`; the client bounds fallback attempts with `GEMINI_MAX_ATTEMPTS=2` and a whole-call `GEMINI_TOTAL_TIMEOUT_SECONDS=16`. It never fabricates a semantic result.
3. In the provider console, set project-level request/token quotas, a monthly budget cap, billing alerts, and key rotation reminders. App-side `GEMINI_AI_LIMIT_PER_IP_PER_MINUTE`, `GEMINI_AI_LIMIT_GLOBAL_PER_MINUTE` and `GEMINI_AI_MAX_CONCURRENCY` are defence-in-depth only; provider quotas are the billing control.
4. Verify locally (uses a fictional KFS; scrubbed before transmission; no key printed):

   ```bash
   cd backend && .venv/bin/python scripts/verify_gemini_live.py
   ```

   A `PASS` result is required before deploying with AI enabled. If `SKIPPED`, the API still works with honest deterministic-only auditing (`ai_status: semantic_unavailable`).

---

## 3. Render — FastAPI backend

The root `render.yaml` is a Blueprint. Review it before creating the service:

| Setting | Value |
| :--- | :--- |
| Service | Web service, `runtime: python`, plan `0.5c-512mb`, region `oregon` |
| Branch | `rebuild/arthacheck-v2` (change after merge if required) |
| Root Directory (`rootDir`) | `backend` |
| Build command | `pip install --no-cache-dir -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health check | `/api/health` |
| Python | `PYTHON_VERSION=3.14.10` (fully qualified, per Render docs) |

Steps:

1. Push the branch (see §0). In Render: **New → Blueprint**, connect the Git provider and repository, select branch `rebuild/arthacheck-v2`. Render detects `render.yaml` at the repo root.
2. Fill the prompted values (`sync: false`). Do not paste them into the YAML:
   - `CORS_ORIGINS` — JSON array with the final HTTPS frontend origin(s), e.g. `["https://arthacheck.vercel.app"]`. Do **not** include `localhost` in production; startup rejects it.
   - `SUPABASE_URL` — the URL from §1.
   - `SUPABASE_SERVICE_ROLE_KEY` — the secret key from §1 (server-side only).
   - `GEMINI_API_KEY` — the key from §2.
3. Non-secret values are already in the Blueprint: `ENVIRONMENT=production`, `API_PREFIX=/api`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_TIMEOUT_SECONDS=12`, `GEMINI_TOTAL_TIMEOUT_SECONDS=16`, `GEMINI_MAX_ATTEMPTS=2`, `GEMINI_AI_LIMIT_PER_IP_PER_MINUTE=20`, `GEMINI_AI_LIMIT_GLOBAL_PER_MINUTE=120`, `GEMINI_AI_MAX_CONCURRENCY=4`, `MAX_UPLOAD_BYTES=10485760`, `SNAPSHOT_TTL_MINUTES=60`, `AUDIT_RATE_LIMIT_PER_MINUTE=30`, `DATA_WRITE_RATE_LIMIT_PER_MINUTE=120`, `TRUST_PROXY_HEADERS=true`, `TRUSTED_PROXY_HOPS=1`, `TRUSTED_PROXY_CIDRS=[]`. Replace `TRUSTED_PROXY_CIDRS` only with verified Render ingress CIDRs; leaving it empty conservatively uses the socket peer and ignores `X-Forwarded-For`. Production `/api/audit` rejects `pdf_base64`; the public workflow sends scrubbed text only.
4. Create the Blueprint and wait for the deploy. Use a paid plan for public hosting; free web services sleep and the first request after idle is delayed.
5. Verify on the deployed host (`https://arthacheck-backend.onrender.com`):

   ```bash
   curl -s https://arthacheck-backend.onrender.com/api/health
   curl -s https://arthacheck-backend.onrender.com/api/data/status
   curl -s https://arthacheck-backend.onrender.com/api/data/schemes
   ```

   Expected: `status: ok`; `supabase_configured: true`; four scheme rules. The `/api/backend/*` prefix exists only on Vercel and is verified in §4. Post-deploy `/api/health` was reported passing on 26 November 2026.

Notes:
- `TRUST_PROXY_HEADERS=true` assumes Render is the only public ingress. If another proxy or a direct origin is exposed, set it to `false` or put an authenticating gateway in front.
- The rate limiter is in-process and therefore per instance. Its sliding-window and AI-concurrency caps are atomic under concurrent requests (`backend/tests/test_rate_limit_concurrency.py`), but they are not shared across instances. With more than one Render instance, move the counters to a shared atomic store (e.g. Render Key Value) before treating them as a hard cap. No shared store was added in this pass because the deployment is single-instance and no multi-instance need was demonstrated.
- API responses set `X-Content-Type-Options`, `Referrer-Policy` and `X-Frame-Options`.

---

## 4. Vercel — Next.js frontend

1. **Add New → Project**, import the same repository and branch `rebuild/arthacheck-v2`.
2. **Root Directory: `web`** — this is required; `web/package.json`, `web/vercel.json` and `web/next.config.ts` live there. Vercel auto-detects Next.js 16.4.6.
3. Build settings (auto-detected from `web/package.json`; confirm them):
   - Install command: `npm install`
   - Build command: `npm run build`
   - Output directory: `.next` — **verified fix**: `web/vercel.json` now pins `"outputDirectory": ".next"` relative to Root Directory `web`, so a CLI or dashboard deploy cannot accidentally publish the repository root.
4. **Environment variables** (no secrets here):
   - `BACKEND_API_URL` = `https://arthacheck-backend.onrender.com` — required, must be HTTPS. The build fails with a clear message if it is missing or non-HTTPS on Vercel.
   - `NEXT_PUBLIC_FINANCE_FALLBACK` = `true` (default; labelled local maths when the API is down) or `false` to show `Calculation unavailable`.
   - `NEXT_PUBLIC_TTS_ENDPOINT` — optional; leave unset to use labelled device speech synthesis.
5. Deploy. The browser only ever calls the same-origin `/api/backend/*` rewrites; the Render URL and all keys stay server-side.
6. After the Vercel domain is final, update Render `CORS_ORIGINS` to that exact HTTPS origin (step 3.2) and redeploy Render.
7. Verify on the deployed Vercel URL (reported passing on 26 November 2026):

   ```bash
   curl -s https://<your-permanent-production-domain>/api/backend/health
   ```

   Expected: the same health JSON as Render `/api/health`. Smoke-test `/`, `/budget`, `/tokens` at 1440px and 390px with the existing Playwright scripts, e.g. `cd web && node scripts/audit-m9.mjs --base=https://<your-permanent-production-domain>`.

`web/vercel.json` pins `framework: nextjs` and `outputDirectory: .next`, and adds `nosniff`, `strict-origin-when-cross-origin`, `DENY` frame policy and a restrictive `Permissions-Policy`. It does not add a CSP because Next.js requires inline bootstrap scripts.

### CLI deployment workflow (from the committed `web/` directory)

Run these commands **inside `web/`**, not at the repository root, so Vercel uses `web/package.json` and `web/vercel.json`:

```bash
cd web
vercel link                                            # link this directory to the Vercel project
vercel env add BACKEND_API_URL production              # value: https://arthacheck-backend.onrender.com
vercel env add NEXT_PUBLIC_FINANCE_FALLBACK production  # value: true
vercel env add NEXT_PUBLIC_TTS_ENDPOINT production      # optional; skip to use device speech
vercel --prod                                          # builds and deploys with outputDirectory .next
```

`next.config.ts` fails the build on Vercel if `BACKEND_API_URL` is missing or not HTTPS, so a misconfigured CLI deploy stops before publishing. After changing the frontend domain, update Render `CORS_ORIGINS` (§3, step 2) and redeploy Render.

---

## 5. Secret and data-safety checklist

- [ ] `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` exist **only** in Render environment variables.
- [ ] `BACKEND_API_URL` is the only backend-related variable in Vercel; no keys in `NEXT_PUBLIC_*`.
- [ ] `git status` shows no `.env` files staged; `git check-ignore backend/.env web/.env` returns both.
- [ ] RLS verification queries in §1.4 show all three tables protected.
- [ ] Anon/publishable key cannot `select` from `session_snapshot` or call the cleanup RPC after migration 0002.
- [ ] Raw KFS bytes and images are never written to Supabase; only coarse buckets, curated scheme rules and sanitized snapshots (schema checked by `docs/FINAL_AUDIT.md` and `backend/tests/test_m9_data.py`).
- [ ] Gemini errors redact the key (`GeminiClient` replaces it with `[REDACTED-KEY]`).

---

## 6. Rollback

- Frontend: Vercel **Deployments → … → Promote to Production** on a previous deployment.
- Backend: Render **Deploy → rollback** to a previous build.
- Database: both migrations are reversibility-sensitive. Migration 0002 drops legacy policies; to restore the 0001 state, re-run just the policy creation from `0001_v2_schema.sql` (`scheme_rule` select policy) and enable the required anon policies manually. Do not revoke the service-role grant without a replacement writer.

---

## 7. Verification evidence (2026-11-26)

All values below are actual outputs from this workspace or operator-reported deployment results, explicitly labelled as such; no result is simulated. Secrets are never printed.

| Check | Result |
| :--- | :--- |
| Backend pytest | **62 passed**, 20 warnings (Pydantic 2.11 `model_fields` deprecation in `ingestion.py`; Supabase client `timeout`/`verify` deprecation). No failures. |
| Frontend typecheck (`tsc --noEmit`) | PASS |
| Frontend lint (`eslint`) | PASS (no output = 0 errors/warnings) |
| Frontend Vitest | **15 files, 89 tests passed** (two PDF.js `standardFontDataUrl` warnings, non-failing) |
| Frontend production build (`next build`) | PASS — routes `/`, `/budget` (partial prerender), `/tokens`, `/icon.svg` |
| Vercel fail-fast | With `VERCEL=1` and no `BACKEND_API_URL`, build stops with `BACKEND_API_URL must be the HTTPS Render service URL when deploying to Vercel.` |
| Gemini live (`verify_gemini_live.py`) | **PASS** — `{"status": "PASS", "model": "gemini-3.5-flash-lite", "fields_returned": [9 fields], "semantic_flags": 1, "pii_sent": false}`. The flag is a request-body assertion, not proof of anonymisation. |
| Supabase connectivity | Reachable at the configured `*.supabase.co` host. |
| Service-role writes | `insert` into `benchmark_anonymous` and two `session_snapshot` rows: **OK**; readback of each row: **1 row**. |
| RLS / anonymous access | `scheme_rule` select **ALLOWED**; anon `select`, `insert`, `delete` on private tables and anon cleanup RPC: **DENIED** (`42501`). Anon read/delete of a live synthetic snapshot: **DENIED** (`42501`). |
| Session cleanup | Service-role `delete_expired_snapshots()` removed the expired synthetic snapshot (`removed=1`); readback after cleanup: **0 rows**. |
| Synthetic cleanup | All three synthetic rows deleted; final readback: **0 rows remaining** in both tables. |
| Public API review | Audit rate limit `200,200,429,429` with `Retry-After: 60`; evil-origin CORS denied; no key material in `/api/health` or `/api/data/status`; snapshot create response contains only `id`, `created_at`, `expires_at` (no payload); no GET route lists snapshots. |
| Local env presence (values masked) | `SUPABASE_URL`, `SUPABASE_KEY` (publishable), `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` all set; `web/.env` absent. |
| Branch check | `git branch --show-current` → `rebuild/arthacheck-v2`; the `AGENTS.md` path refers to this branch, not a missing directory, so no files were moved. |
| Render deployment (operator-reported) | Deployed from `render.yaml` on 26 November 2026 at https://arthacheck-backend.onrender.com; `GET /api/health` reported passing. Not independently re-checked from this workspace. |
| Vercel deployment (operator-reported) | Deployed from committed `web/` on 26 November 2026; `GET /api/backend/health` reported passing. Permanent production domain was not provided and is recorded only as a placeholder. |
| Vercel output directory | `"outputDirectory": ".next"` persisted in `web/vercel.json`; verified fix for CLI/dashboard deploys from `web/`. |

---

## 8. Is ArthaCheck ready for public hosting?

**Deployed and publicly hosted as of 26 November 2026** (operator-reported). Render serves the FastAPI backend at https://arthacheck-backend.onrender.com; Vercel serves the Next.js frontend from the committed `web/` directory. Both post-deploy health checks were reported passing. Code, live Supabase operations, RLS restrictions, cleanup and API security checks all pass.

Remaining limitations, stated honestly:

1. The **permanent Vercel production domain was not supplied**. It is recorded as `<your permanent production domain>`; no hostname has been invented. If a custom domain is later attached, update Render `CORS_ORIGINS` and redeploy.
2. The live URL health checks were **reported by the operator**, not independently re-verified from this workspace.
3. Hosted vernacular TTS is unconfigured (device speech is the labelled fallback), official scheme-wide rate quotes do not exist (comparisons use a disclosed reference rate), and multi-instance rate limiting needs a shared store.
4. Secrets remain only in the platform dashboards/ignored `.env` files; nothing sensitive is tracked in Git.

No blocker is hidden by simulated results.
