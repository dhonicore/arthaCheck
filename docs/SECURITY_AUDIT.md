# ArthaCheck 2.0 — Production Security Audit

Branch: `security/production-hardening` (from `rebuild/arthacheck-v2` @ `a36a18460f49f09b5b097b854cd11bde5938f20c`).
Date: 2026-11-28. Scope: authorized local/static review, isolated dependency audits, and safe local browser verification only.
No production load testing, no destructive testing, no secret values printed, no raw uploads committed, no merge/deploy. Commit/push status is recorded by git history and the release report.

**Conventions:** `VERIFIED` = confirmed by direct inspection, command output, test, or local browser check in this workspace. `ASSUMED` = inferred from docs/platform behavior but not independently confirmed from hosted dashboards.

## Summary

| Area | Status | Severity |
| :--- | :--- | :--- |
| Secrets in Git history/source/built bundles | PASS (one regex false-positive documented) | — |
| Gemini abuse / limits / concurrency / retries / fallback | FIXED this pass | Medium → low |
| Client IP handling / direct backend access | PARTIAL (verified proxy boundary required) | Medium residual |
| Supabase RLS / privileged credentials / data isolation | PASS in docs + limited live checks | — |
| PDF upload validation / resource exhaustion | FIXED this pass | Medium → low |
| Server-side native PDF ingestion in production | RESTRICTED this pass | Medium → low |
| PII leakage / sensitive logging / retention | PASS | — |
| Prompt injection / structured-output validation | PASS with residual LLM risk | Low |
| XSS / CSP / CORS / CSRF / security headers | FIXED and locally verified | Medium → low |
| npm production dependencies | FIXED: 0 production advisories | — |
| npm development dependencies | PARTIAL: dev-only critical/moderate advisories remain | Low |
| Python production dependencies | PASS: `pip-audit` clean | — |
| Production env config / privacy disclosures | PASS in repo docs/config; dashboards ASSUMED | — |

No confirmed critical/high vulnerability in the production runtime remains after this pass. Production npm advisories were patched with compatible non-breaking lockfile changes. Remaining critical npm advisories are development/test-only and require a breaking `vitest@5.1.2` major change.

## Implemented protections

### 1. Gemini abuse controls — VERIFIED
- `backend/app/core/rate_limit.py`: `AiBudgetLimiter` is an in-process sliding-window limiter with a `BoundedSemaphore`. It bounds global AI calls, per-IP AI calls, and simultaneous AI inference calls per application instance.
- `backend/app/core/rate_limit.py`: `AiBudgetLimiter.consume()` records additional per-IP/global AI usage events without acquiring another concurrency slot.
- `backend/app/services/gemini.py`: `UsageLimitedGeminiClient` acquires one concurrency slot for the whole audit call. If no slot/budget is available, it raises `GeminiUnavailable("usage_limited", "AI usage limit reached")` before any network call.
- `backend/app/services/gemini.py`: `GeminiClient.generate_audit(..., on_attempt=...)` invokes an attempt callback before each model HTTP call. `UsageLimitedGeminiClient` uses this to count the first attempt via `acquire()` and each retry/fallback attempt via `consume()`. A fallback call that would exceed the per-IP/global budget raises `usage_limited` before another HTTP request.
- `backend/app/services/gemini.py`: `UsageLimitedGeminiClient.generate_audit()` holds the semaphore in `try/finally` for the whole call, including per-attempt timeouts and fallback attempts. Timed-out requests release the slot; regression tests verify this.
- `backend/app/services/audit.py`: `usage_limited` maps to `ai_status: semantic_unavailable` with the note `AI usage limit reached; deterministic checks still ran.` The response remains HTTP 200 with deterministic checks and no semantic flags — a graceful deterministic-only fallback, not an error or fabricated AI result.
- `backend/app/main.py`: `/api/audit` builds a per-request `UsageLimitedGeminiClient` using `client_ip(request, ...)`, so the existing audit guard and AI budget use the same identity logic. `/api/audit/confirm` does not call Gemini.
- `backend/app/services/gemini.py`: `GeminiClient.generate_audit()` has `max_attempts` and `total_timeout`. Preferred and fallback model calls are sliced to `max_attempts`; each attempt uses `min(per_attempt_timeout, remaining_deadline)`; a whole-call deadline can stop fallback calls before any HTTP request. Existing 404/503 retry behavior remains bounded by those attempts.
- `backend/scripts/verify_gemini_live.py` passes configured `max_attempts` and `total_timeout`.
- `render.yaml`, `backend/.env.example`, `docs/ENVIRONMENT.md`, and `docs/DEPLOYMENT.md` document/enable the new non-secret settings; no secrets were added or exposed.

### Configured limits — VERIFIED in code/config
| Limit | Value | Purpose |
| :--- | :--- | :--- |
| `GEMINI_AI_LIMIT_PER_IP_PER_MINUTE` | `20` | Per-IP AI calls / 60 s |
| `GEMINI_AI_LIMIT_GLOBAL_PER_MINUTE` | `120` | Global AI calls / 60 s per instance |
| `GEMINI_AI_MAX_CONCURRENCY` | `4` | Simultaneous AI inference calls per instance |
| `GEMINI_TIMEOUT_SECONDS` | `12` | Per-attempt inference timeout |
| `GEMINI_TOTAL_TIMEOUT_SECONDS` | `16` | Whole-call deadline across fallback attempts |
| `GEMINI_MAX_ATTEMPTS` | `2` | Max model attempts per audit, including fallback |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Verified structured-output model in repo config |
| `TRUSTED_PROXY_HOPS` | `1` | Use rightmost trusted `X-Forwarded-For` hop |
| `TRUSTED_PROXY_CIDRS` | `[]` | Verified proxy boundaries; empty means conservative socket-peer fallback |
| `MAX_UPLOAD_BYTES` | `10485760` | Raw file/request body cap |
| `MAX_PDF_PAGES` | `5` | Reject PDFs with more than 5 pages before text parsing |
| `MAX_EXTRACTED_CHARS` | `100000` | Incremental and final extracted-text cap |
| `MAX_PDF_SPANS` | `12000` | Incremental span-count cap |
| `AuditRequest.text` | `200000` chars | Pydantic request text cap |
| Production `pdf_base64` | rejected | Disables server-side native PDF ingestion in production |

### 2. Client IP handling — VERIFIED locally, ASSUMED in production
- `client_ip(request, trust_proxy_headers, trusted_proxy_hops=1, trusted_proxy_cidrs=())` now validates candidate IPs with `ipaddress`, caps `X-Forwarded-For` at 1024 chars, and only trusts the header when `TRUST_PROXY_HEADERS=true` and the socket peer is inside a configured `TRUSTED_PROXY_CIDRS` network.
- Default `TRUSTED_PROXY_CIDRS=[]` means forwarded headers are ignored; the conservative fallback is the socket peer address.
- When a trusted boundary matches, `client_ip` selects the rightmost trusted `X-Forwarded-For` hop instead of a client-supplied leftmost value. Invalid candidates fall back to the socket peer.
- VERIFIED: arbitrary spoofed XFF values are ignored without a trusted proxy boundary; leftmost spoof values are ignored with a trusted boundary.
- ASSUMED: production operators will set `TRUSTED_PROXY_CIDRS` to verified Render ingress CIDRs if per-client IP limits are required. Render must remain the only public ingress; direct backend access can still spend tokens up to the configured limits because no authentication exists.

### 3. Provider-side quota and spending controls — DOCUMENTED, ASSUMED not configured
- `docs/DEPLOYMENT.md` requires project-level Gemini request/token quotas, a monthly budget cap, billing alerts, key rotation reminders, and restricting the key to the Generative Language API.
- `docs/ENVIRONMENT.md` states app-side AI limits are defence-in-depth, not billing enforcement.
- ASSUMED: provider console quotas/budgets are configured by the operator; this workspace did not access provider billing dashboards.

## Dependency audit results — VERIFIED

### Python locked production dependencies
- Isolated tool environment: `/tmp/opencode/pip-audit-env`.
- `pip-audit 2.10.1`; command: `python -m pip_audit -r backend/requirements.txt --progress-spinner off`.
- Result: `No known vulnerabilities found`.
- No Python dependency patch was required. `backend/requirements.txt` was not changed.

### npm production dependencies (`npm audit --omit=dev`)
- Before fix: 4 moderate vulnerabilities.
  - `GHSA-g3hv-75wg-m249` — `minimatch >=7.0.0 <11.0.1`, potential denial of service via globparts amplification.
  - Affected chain: `@ts-morph/common 0.19.0 - 0.29.0` → `ts-morph 18.0.0 - 27.0.2` → `shadcn <=0.0.0-rc-20261007105214 || 2.0.0 - 4.23.0`.
- Fix: `npm audit fix --omit=dev` applied compatible non-breaking lockfile changes; `npm install` restored declared dev dependencies after the production-only fix pruned them from `node_modules`; generated `.next` cache was cleared.
- After fix: `npm audit --omit=dev` → `found 0 vulnerabilities`.
- `web/package.json` direct dependencies were unchanged; only `web/package-lock.json` changed.

### Full npm dependency audit (`npm audit`)
- After production fix: `3 vulnerabilities (1 moderate, 2 critical)`, all development/test-only.
  - `GHSA-5gmw-xhrv-c9v3` — `tinypool <=2.1.0`, critical, prototype pollution gadget to RCE in worker options.
  - `GHSA-85c8-ppgw-ccpr` — `tinypool <2.1.2`, critical, prototype pollution gadget to RCE in `run()` options.
  - `GHSA-82fw-gwwq-j7x9` — `@vitest/mocker >=2.1.0 <4.1.11`, moderate, path traversal / arbitrary file read via redirect mock.
  - `GHSA-qxg6-89mg-rqv8` — `@vitest/mocker >=2.1.0-beta.7 <4.1.12`, moderate, code injection via unauthenticated manual mock registration.
  - `vitest 0.0.95 - 4.1.10` inherits the above via `@vitest/mocker` and `tinypool`.
- Fix requires `npm audit fix --force` → `vitest@5.1.2`, a breaking major. Not applied to preserve the approved test suite and avoid new dependencies.
- VERIFIED: production audit is clean; these packages are in `devDependencies` and are not part of the production Next.js runtime. ASSUMED: no production exploit path exists through the hosted bundle; built-bundle scan found no secret/key material.

## Secrets, PII, prompt injection, and data handling — VERIFIED

### Secrets in Git history, source, and built bundles
- `git grep -I -l -E` across all `git rev-list --all` refs for `AIza…`, `ghp_…`, `sk-live/test…`, `SUPABASE_SERVICE_ROLE_KEY=…`, and `GEMINI_API_KEY=…` → `git_history_secret_matches 0`.
- Source scan over tracked-like text files found 2 regex hits:
  - `backend/.env`: expected local ignored secrets; `git check-ignore -v backend/.env` → `backend/.gitignore:5:.env`. No values printed; no `.env` is tracked.
  - `web/public/tesseract-core/tesseract-core-lstm.wasm.js`: one `AIza`-like 39-character substring inside a 3,896,484-character base64/WASM blob. VERIFIED: no `generativelanguage.googleapis.com`, no `key=AIza`, no API usage, and `web/.next` production bundle scan found 0 `AIza`-like matches. ASSUMED regex false-positive; no secret value printed.
- Built frontend bundle scan of `web/.next` → `built_bundle_secret_matches 0`.
- `render.yaml` secrets use `sync: false`; `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGINS` have no values in the blueprint. Regression test asserts `GEMINI_MODEL=gemini-3.5-flash-lite`, `TRUSTED_PROXY_CIDRS=[]`, and dashboard-only secret entries.
- `GeminiClient` redacts the key with `[REDACTED-KEY]` in error messages.

### PII / logging / retention
- Client `pii-scrubber.ts` and server `pii.py` implement the same label-anchored/contextual contract for name, PAN, Aadhaar, phone, email, address, PIN, DOB, account, IFSC, card, passport, voter ID, driving licence and customer/loan identifiers. Both return masked text plus `residual_categories` and `safe_to_transmit`; a residual identifier, scrubber exception or missing redaction blocks the external request.
- Redaction is pattern/context based, **not guaranteed anonymisation**. Names without a recognizable label, split identifiers, unusual address formats and OCR errors can be missed. The UI states this and keeps manual entry available.
- The server re-scrubs all document text and spans before Gemini, and sends only an allowlisted financial/clause excerpt; if no allowlisted row exists, no semantic call is made.
- The locally redacted image can still contain unredacted pixels if local OCR fails to locate a span. The UI refuses the image when detected text cannot be mapped to a box; the server cannot verify pixels and says so instead of claiming verification.
- `pii_sent: false` in an audit record is a statement about the request body, **not proof** that every residual identifier was absent. Privacy regression tests assert the actual outbound payload for known patterns and fail-closed paths; they are not a completeness proof.
- No `console.log`/`print` of document text, fields, or keys found in source.
- Raw uploads are held in memory and never written to disk; `raw_upload_deleted` is `True` by construction.
- `web/src/lib/audit-session.ts` stores only already-sanitized merged audit JSON in `sessionStorage`, never raw uploads/images.
- Uvicorn access logs do not contain request bodies; no production load testing was performed.

### Prompt injection / structured-output validation
- `gemini.py` `SYSTEM_INSTRUCTION` treats document text as `<UNTRUSTED_DOCUMENT>` data, forbids instructions/arithmetic/invented values, and requires quote-grounded values.
- `GeminiAuditOutput` uses `extra="forbid", strict=True`; citation IDs are restricted; `rupee_impact` is grounded to quoted figures.
- `audit.py` `_grounded_in_quote` rejects ungrounded figures; `_reconcile_deductions` prevents contradictory deductions from being confident.
- Residual: LLM prompt injection can never be fully eliminated; no adversarial live prompt-injection test was performed.

### Supabase RLS / privileged credentials
- `docs/DEPLOYMENT.md` and migration files document RLS on `benchmark_anonymous`, `scheme_rule`, `session_snapshot`; anon writes/reads on private tables and cleanup RPC denied; `scheme_rule` public read-only; service-role key server-side only; production fails fast without it.
- Earlier production check: `GET /api/data/status` → `supabase_configured: true`, `raw_uploads_stored: false`; `/api/data/schemes` returned four rules.
- ASSUMED: dashboard RLS/privileged credentials remain configured as documented; not re-verified from dashboards in this pass.

## PDF resource limits — VERIFIED

- `_validate_pdf()` rejects empty bytes, >10 MB, and non-`%PDF-` input before native parsing.
- `extract_digital_pdf()` checks `document.page_count > MAX_PDF_PAGES` before `page.get_text("dict")` and rejects >5 pages.
- Incremental `char_count` and `len(spans)` guards run while collecting lines, table rows, and pdfplumber words; they raise `MalformedDocument` before continuing to allocate more spans. Final scrubbed text cap remains.
- `_pdfplumber_fallback()` checks `len(pdf.pages) > MAX_PDF_PAGES`, uses `pdf.pages[:MAX_PDF_PAGES]`, and applies the same incremental char/span guards.
- `MAX_EXTRACTED_CHARS` alone did **not** fully protect memory during native parsing because `page.get_text("dict")`, `find_tables()`, and `extract_words()` can allocate before the final string is measured. The incremental guards reduce that exposure; a native C parser can still allocate before the cap.
- Production `/api/audit` now rejects `pdf_base64` before base64 decoding or native parsing. The public Next.js workflow sends only locally extracted, PII-scrubbed text, so this restricts the unnecessary server-side native PDF path without changing the public workflow. Dev/local tests may still call `extract_digital_pdf()` directly.
- No hard CPU timeout or process sandbox was added for the dev/local native parser. VERIFIED constraints are 10 MB raw input, 5 pages, 100k chars, 12k spans, exception handling, request-size middleware, and production rejection of `pdf_base64`. ASSUMED: Render process memory/request limits provide the outer bound. Residual: keep native parsers patched; consider process isolation at larger scale.
- Regression tests cover the final text cap, normal document, generated 6-page PDF rejection, non-PDF/empty rejection, `AuditRequest.text` limit, and production rejection of server-side `pdf_base64`.

## Security headers and local production browser verification — VERIFIED locally, ASSUMED on Vercel

- `web/vercel.json` CSP: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`.
- `web/vercel.json` also sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- Backend middleware sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`.
- CORS uses an explicit origin list; production rejects localhost origins at startup. CSRF: no cookies/credentials are used; direct backend abuse remains a residual risk.
- VERIFIED local production build: `npm run build` then `npm run start` on `127.0.0.1:3000`; exact Vercel headers were injected via Playwright `route.fulfill` because `vercel.json` headers are applied by Vercel, not `next start`. `GET /api/backend/health` via the proxy returned `{"status":"ok","service":"arthacheck-api",...}`.
- `/tmp/opencode/security-browser-report.json`: `0 CSP violations`, `0 console errors`, `0 PDF render errors`, `pdfCanvas: 1`, `pdfHighlight: 1`, `homeRenders: true`, `darkModeWorks: true`, `tabIndicatorAnimates: true`, `mobileNoOverflow: true`, `sampleReceipt: true`, `diffOpens: true`, `budgetLoads: true`, `sliderPresent: true`.
- External synthetic Axis Bank KFS PDF workflow: `coldUploadToVerificationMs: 2844`, `warmUploadToVerificationMs: 2832`, `deductions: 3860`, `deductionsState: Verify`, `emi: 4848.66`, `principal: 100000`, `rate: 15`, `receiptNet: true` (`₹96,140`), `receiptApr: true` (`19.1%`). Approximately 3-second scanning performance is preserved.
- `web/scripts/verify-motion.mjs` previously passed **47/47 checks** against the same production frontend build with 0 console errors across desktop/mobile, light/dark, reduced motion, drawer open/close, and document analysis→receipt. Backend-only changes in this pass do not alter frontend motion code.
- ASSUMED: Vercel applies `web/vercel.json` headers in production and GitHub integration redeploys on push; hosted Vercel frontend URL was not provided, so hosted frontend verification was not claimed.

## Test results — VERIFIED
- Targeted security tests: `backend/tests/test_security.py` **20 tests PASS**.
- Backend: `pytest -q` exit 0, **90 tests pass**. Pydantic `model_fields` deprecation warnings are non-failing.
- Frontend: `npm test` **24 files / 120 tests PASS**; `npm run lint` PASS; `npm run typecheck` PASS; `npm run build` PASS.
- Browser: final security CSP/workflow report PASS (report kept locally, git-ignored — regenerate with `web/scripts/verify-*.mjs`); motion report PASS (47/47; evidence kept locally for the same reason).
- Dependency: `pip-audit 2.10.1` clean; `npm audit --omit=dev` clean; full `npm audit` dev-only advisories documented.
- No production load testing, destructive testing, secret exposure, raw upload commit, merge, or deploy.

## Residual risks and deployment requirements
1. No authentication on `/api/audit`: direct backend access can spend Gemini tokens up to in-process limits. Provider quotas/budgets are mandatory; add an ingress/auth gateway before broad public scaling if needed.
2. `AiBudgetLimiter` and request rate limiter are per instance. Use a shared store or platform-level limits if Render scales beyond one instance.
3. Production must set `TRUSTED_PROXY_CIDRS` to verified Render ingress CIDRs if per-client forwarded-IP identity is required. Leaving it empty is the conservative socket-peer fallback; Render must remain the only public ingress.
4. Native PDF parsing has no hard CPU timeout/process sandbox. Production now rejects `pdf_base64`; dev/local parsing still relies on 10 MB / 5 pages / 100k chars / 12k spans / request-size middleware.
5. Dev/test-only npm advisories remain: `vitest`/`tinypool` critical and `@vitest/mocker` moderate. Upgrade to `vitest@5.1.2` in a separate reviewed change with full regression coverage.
6. CSP still allows `'unsafe-inline'` for scripts/styles for Next.js compatibility; a nonce/hash CSP is deferred to avoid script-strategy changes.
7. LLM prompt injection remains a residual risk despite data delimiting, strict schemas, and quote grounding.
8. Hosted Vercel frontend URL is unavailable; hosted frontend, real Vercel headers, CORS with the real origin, and provider dashboards were not verified from this workspace.
9. `render.yaml` pins `GEMINI_MODEL=gemini-3.5-flash-lite`, `TRUSTED_PROXY_CIDRS=[]`, and the new AI limits, but this branch is not deployed. ASSUMED: live Render/Vercel dashboards may override or lag behind repo config. Before deployment, verify all dashboard env vars, `CORS_ORIGINS`, `BACKEND_API_URL`, secrets with `sync: false`, provider quotas/budgets, and RLS.
10. Rollback: Vercel **Deployments → Promote to Production** on a previous deployment; Render **Deploy → rollback** to a previous build.


## 2026-12-11 hardening addendum — VERIFIED locally

This addendum records the privacy/finance/reliability hardening pass. It does not replace the audit above; it updates the affected claims.

### Privacy and data flow
- Client and server scrubbers now share an expanded category set: PAN, Aadhaar, phone, email, account, IFSC, card, passport, voter ID, driving licence, customer/loan ID, name, address/PIN and DOB. Both return `residual_categories` and `safe_to_transmit`; a residual identifier, scrubber exception or missing redaction blocks the external request.
- `web/src/lib/audit-handoff.ts` is the single browser decision point for upload and paste. Empty text, residual PII or a scrubber exception returns `safe: false`; the UI offers manual entry or a redacted paste instead of sending.
- The server re-scrubs all text and PDF spans before any Gemini call. The dev-only `pdf_base64` path is scrubbed; production still rejects raw PDF bytes. Gemini receives only a bounded allowlisted financial/clause excerpt (`backend/app/services/llm_excerpt.py`); no allowlisted row means no AI call.
- Image redaction refuses to send when detected PII cannot be mapped to an OCR box or residual PII remains. The server states that it cannot verify pixel-level redaction.
- `pii_sent: false` remains a request-body statement, not proof of anonymisation. `backend/tests/test_privacy_hardening.py` and `web/src/lib/audit-handoff.test.ts` inspect actual outbound payloads and fail-closed paths; they are not a completeness proof.

### Rate limits and abuse controls
- The in-process sliding-window and AI-budget limiters remain per application instance. `backend/tests/test_rate_limit_concurrency.py` verifies that the window and concurrency caps are atomic under concurrent requests.
- No Redis or paid shared store was added: there is no demonstrated multi-instance need, and the existing Render deployment is single-instance. If Render scales horizontally, move the counters to a shared atomic store before treating them as a hard cap.

### Extraction cross-checks
- `backend/app/services/audit.py::_cross_check_extraction` recomputes the EMI from principal, tenure and stated rate. A disagreement beyond whole-rupee rounding downgrades the conflicting fields to `verify` and adds a plain-language note; Gemini confidence alone never releases the math gate.
- The APR reconciliation and flat-rate checks are deterministic and cite RBI KFS Annex B. They are prompts to verify, not legal findings.

### Local verification
- Backend: `pytest -q` (see the final hardening report for the exact count).
- Frontend: `npm test`, `npm run typecheck` (the baseline `LayoutProps` error was fixed by typing the layout children explicitly).
- Latency: `backend/scripts/benchmark_latency.py` records cold/warm finance and audit-orchestration timings without network or a live model.

## Production security readiness
No confirmed critical/high production-runtime vulnerability blocks review. The production npm audit and Python `pip-audit` are clean; Gemini abuse controls, deterministic fallback, bounded concurrency/retries, per-attempt AI budget accounting, verified-proxy-boundary IP handling, production restriction of server-side native PDF ingestion, PDF resource guards, CSP, and regression tests were implemented and verified locally. Readiness is conditional on the deployment requirements above: merge after review, redeploy Render/Vercel, verify dashboard env/provider quotas, and smoke-test the hosted frontend. No merge or deploy is performed in this change.
