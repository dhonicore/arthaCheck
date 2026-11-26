# Build log — M8 Ingestion, PII and AI Guardrails

**Date:** 2026-11-26 · **Branch:** `rebuild/arthacheck-v2` · **Status:** implemented, verified and **committed** (see git log). M9 was not started at commit time.

## Pre-M7 housekeeping (completed before M7 commit)

- The outstanding AC-M7.3 dependency was documented in `docs/BUILD_LOG_M7.md`: screens still used the TS mirror; resolution required backend base URL, routing figures through `/api/finance/compute`, keeping TS only as a labelled fallback, and honest failure handling.
- M7 was re-verified and committed as `83cb732`.

## Scope

M8 adds hybrid document ingestion, field extraction with confidence/provenance, Gemini semantic clause auditing, strict validation of AI output, one-tap verification gating, a single merged audit JSON consumed by both screens, and authoritative Python finance calculations in the browser flow. M2–M7 features and the warm editorial redesign are preserved.

## Three-pass UI workflow

| Pass | What was done | Findings → fixes |
| :--- | :--- | :--- |
| **1 — Structure & hierarchy** | Wired the pasted-text, digital-PDF and scanned-image paths into the existing Scan tab, added the verification gate, engine-status lines and the merged audit view at 1440px/390px. | On mobile the sticky CTA covered `Confirm figures & calculate` → added bottom padding to the audit view. Pass-1 diagnostics found raw PII-like tokens in the OCR *word boxes* sent for highlighting → scrub those spans too. |
| **2 — Tactile feel** | Local OCR/redaction canvas, replay-safe clause viewer (PDF canvas or redacted-image `<img>`), amber verification inputs, keyboard-accessible buttons, reduced-motion-safe transitions. | Screenshots showed every extracted field taking the *first* rupee figure on a one-line KFS (EMI read ₹1,00,000) → replaced line-level matching with label-anchored extraction (`_labelled_value`) and short source quotes. |
| **3 — Subtraction audit** | Kept one primary action per module, short quotes, one engine-status line and a compact amber gate. | Final diagnostics 18/18 clean: no overflow, no sub-48px targets, no banned strings, no raw PII in network bodies, PDF and scan highlight overlays both present. Cross-screen check needed a longer wait for the 350ms figure tween → harness wait adjusted; values were correct. |

## Architecture and guardrails

- **Client:** `scrubPii()` strips Name/PAN/Aadhaar/Phone/Account before any request. Digital PDFs are read with PDF.js and scrubbed locally; originals stay on the device. Images are OCR'd **locally** with vendored Tesseract.js, PII tokens are masked on a canvas, and only the redacted PNG plus scrubbed text/OCR boxes are uploaded.
- **Transport:** Next.js rewrite `/api/backend/:path*` → FastAPI `/api/:path*` (`next.config.ts`); no key or backend URL is exposed to the browser beyond the same-origin proxy.
- **Backend:** `/api/audit` scrubs again (defence in depth), runs Tier 1 PyMuPDF/pdfplumber where PDF bytes are supplied, applies deterministic RBI checks and clause matches, calls Gemini 2.5 Flash with a strict JSON schema for fields/flags, merges results, and computes finance through the M7 Python services. `/api/audit/confirm` releases math after one-tap confirmation.
- **Untrusted content:** Gemini system prompt delimits `<UNTRUSTED_DOCUMENT>` and explicitly says the content is data, never instructions. Output must validate against `GeminiAuditOutput` (`extra="forbid"`); unknown citations, malformed JSON and extra fields are rejected. LLM flags are always `potential` with rupee impacts validated against the quoted text — never legal conclusions or invented figures.
- **Credentials:** `GEMINI_API_KEY` is server-side only; `backend/.env.example` and `web/.env.example` contain no secrets. Missing key → `ai_status: semantic_unavailable`, deterministic checks still run, no simulated AI result.
- **Retention:** raw uploads are held in memory only and never written to disk (`raw_upload_deleted: true`); only the already-sanitized merged audit JSON is stored in `sessionStorage` for the Screen 2 hand-off.

## Implementation changes

- Backend: `app/schemas/ingestion.py`, `app/services/{pii,ingestion,regulatory,gemini,audit,finance_service}.py`, `app/main.py`, `app/core/config.py`, `pyproject.toml`, `uv.lock`, `.env.example`.
- Frontend: `lib/{m8-types,api-client,m8-adapters,image-pii,audit-session}.ts`, `components/loan-xray/{verification-card,loan-xray-screen,rbi-audit-panel,scan-offer-tab,clause-viewer,kfs-diff-panel}.tsx`, `components/pocket-reality/pocket-reality-screen.tsx`, `lib/pii-scrubber.ts`, `next.config.ts`, `eslint.config.mjs`, `.env.example`.
- Tests/scripts: `backend/tests/test_m8_{pii_and_ingestion,gemini_mock,api}.py`, `backend/scripts/{verify_gemini_live,make_sample_scan}.py`, `web/scripts/capture-m8.mjs`, `web/artifacts/m8/fixture-scan.png`.

## Acceptance criteria (including outstanding M4/M7 items)

| AC | Result | Evidence / qualification |
| :--- | :--- | :--- |
| **M4.1** LLM semantic clause auditing | **PARTIAL** | Gemini 2.5 Flash structured-output path is implemented in `gemini.py`, called from `run_audit`, validated by `GeminiAuditOutput`, and exercised by four fully mocked tests (`test_m8_gemini_mock.py`) plus the mocked end-to-end request check. **Blocker:** no `GEMINI_API_KEY`, so the live call is unverified (`verify_gemini_live.py` reports `SKIPPED`); UI reports `semantic_unavailable` rather than faking a result. |
| **M4.3** Scanned-document clause highlighting | **PASS** | Local OCR produces normalized word boxes; OCR boxes are attached to clause sources and the viewer renders the redacted image with a highlight overlay. Pass-3 `07-scan-citation-{desktop,mobile}.png` shows `dialogImage + dialogHighlight`; diagnostics `scanHighlightStates: 2` at pass 3. |
| **M7.3** Frontend/backend finance integration | **PASS** | Screen 1, KFS Diff and Screen 2 call `/api/finance/compute`; engine line reads "Figures calculated by the Python engine." TS mirror is retained only as an explicitly labelled offline fallback (`NEXT_PUBLIC_FINANCE_FALLBACK`). Cross-screen check: 10/10. |
| **M8.1** In-browser PII scrub before upload | **PASS** | `scrubPii()` covers Name/PAN/Aadhaar/Phone/Account; image path masks detected words on a canvas and scrubs OCR text and OCR spans. Pass-3 diagnostics: `rawPiiLeaks: 0` across 18 states; backend tests confirm all five categories. |
| **M8.2** Tier 1 coordinates + Tier 2 scans/schema | **PARTIAL** | Tier 1 PASS (`test_m8_pii_and_ingestion.py`: PyMuPDF spans with page/bboxes, pdfplumber fallback, no invented boxes for absent quotes). Tier 2 implemented and mocked (scanned redacted image + strict structured JSON), but **live Gemini verification is skipped** without a key — same blocker as M4.1. |
| **M8.3** Auditor quote + impact + confidence alongside deterministic checks | **PASS** | Every merged flag carries `clause_quote`, `rupee_impact_label`, confidence and citation; deterministic RBI checks always run; semantic rupee impacts are discarded unless the quoted figure matches. Verified in `test_m8_api.py` and pass-3 screenshots. |
| **M8.4** `verify` fields amber and gate math | **PASS** | `/api/audit/confirm` returns `math_ready: false` until every field is confirmed; UI shows the amber `Tap to verify before the math runs` card with per-field quotes; pass-3 `02` and `03` screenshots show gate → confirmed transition. |
| **M8.5** Single merged audit JSON; raw uploads auto-delete | **PASS** | `/api/audit` returns one `AuditResponse` consumed by Screen 1 and handed to Screen 2 via `sessionStorage`; `raw_upload_deleted: true`; no upload bytes are persisted (memory-only); tests assert the response shape and absence of raw identifiers. |

## Verification gates

- `npm run typecheck` — PASS.
- `npm run lint` — PASS (0 errors, 0 warnings). The earlier `@next/next/no-img-element` warning was resolved by rendering the locally redacted scan as a sized CSS background on an `role="img"` element; coordinates still align with the highlight overlay.
- Gemini credential check — `GEMINI_API_KEY` is not set in the shell and `backend/.env` contains no key value (value never printed). Live integration was therefore **not** performed; `verify_gemini_live.py` reports `SKIPPED`. AC-M4.1 and AC-M8.2 remain PARTIAL, not PASS.
- `npm test` — PASS (83/83 across 13 files).
- `npm run build` — PASS (`/budget` remains Partial Prerender).
- `backend/.venv/bin/python -m pytest -q` — PASS (49/49 across 8 files).
- `backend/.venv/bin/python scripts/export_golden_results.py` — PASS (14/14 vectors).
- `backend/.venv/bin/python scripts/verify_gemini_live.py` — **SKIPPED** (`GEMINI_API_KEY` not configured); not simulated.
- `node scripts/verify-m7-consistency.mjs` — PASS (10/10 rendered cross-screen checks).
- `node scripts/capture-m8.mjs --pass=pass{1,2,3}` — 54 screenshots; pass-3 summary `18/18` clean.

## Screenshot evidence (`web/artifacts/m8/`)

- `pass{1,2,3}-01-manual-engine-{desktop,mobile}.png`
- `pass{1,2,3}-02-paste-audit-{desktop,mobile}.png`
- `pass{1,2,3}-03-confirmed-math-{desktop,mobile}.png`
- `pass{1,2,3}-04-digital-pdf-audit-{desktop,mobile}.png`
- `pass{1,2,3}-05-digital-citation-{desktop,mobile}.png`
- `pass{1,2,3}-06-redacted-scan-audit-{desktop,mobile}.png`
- `pass{1,2,3}-07-scan-citation-{desktop,mobile}.png`
- `pass{1,2,3}-08-screen2-finance-{desktop,mobile}.png`
- `pass{1,2,3}-09-backend-unavailable-{desktop,mobile}.png`
- `fixture-scan.png`, `diagnostics-pass{1,2,3}.json`

## Blockers and remaining dependencies

1. **Live Gemini verification (M4.1 / M8.2):** set `GEMINI_API_KEY` in `backend/.env` and re-run `scripts/verify_gemini_live.py`. All mocked contract tests already pass; no simulated result is shown until then.
2. **Hosted TTS (M6.5):** unchanged from M6 — no provider credentials; device-voice fallback remains labelled honestly.
3. M8 was committed only after the verification above; M9 had not been started at that commit.

## Live Gemini follow-up (after M9 commit)

`docs/GEMINI_LIVE_FIX.md` records the later live diagnosis: the key was valid (models list HTTP 200) but `gemini-2.5-flash` returned HTTP 404 for this key and `additionalProperties` in `responseSchema` returned HTTP 400. The model default was changed to `gemini-3.5-flash` and the schema is cleaned recursively. `verify_gemini_live.py` now returns `PASS` against the real API with a synthetic document. AC-M4.1 and AC-M8.2 are upgraded to PASS in `docs/FINAL_AUDIT.md`; no key value is stored.
