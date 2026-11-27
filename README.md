# ArthaCheck V2 — Adversarial Loan Auditor & Cashflow Survival Simulator

Borrower-first loan decision support. Two screens: a zero-friction **Loan X-Ray** (true cost, RBI red flags, KFS Diff) and **Pocket Reality** (FOIR, three-state survival, stress sandbox and contextual actions). All financial arithmetic is deterministic Python; AI only reads, extracts, explains and audits clauses.

**Branch:** `rebuild/arthacheck-v2`. This README documents V2. The V1 React/Vite + Express + SQLite prototype remains under `client/`, `server/` and root `scripts/` for reference only; see “Legacy V1” below.

---

## Quick start (V2)

Requirements: Node 22+, Python 3.11+, `uv`.

```bash
# Frontend dependencies
cd web && npm install && cd ..

# Backend dependencies (creates backend/.venv)
cd backend && uv sync && cd ..

# Terminal 1 — FastAPI on http://localhost:8000
cd backend && .venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Next.js on http://localhost:3000
cd web && npm run dev
```

Open http://localhost:3000. The Next.js rewrite `/api/backend/* → http://localhost:8000/api/*` is configured from `BACKEND_API_URL` (see `web/.env.example`).

If the backend is not running, the UI uses its explicitly labelled local TypeScript fallback (golden-vector parity verified). Set `NEXT_PUBLIC_FINANCE_FALLBACK=false` to disable that fallback.

### Optional services

- **Gemini 2.5 Flash semantic clause auditing:** copy `backend/.env.example` to `backend/.env` and set `GEMINI_API_KEY`. Never commit `.env`. Without a key the app reports `Semantic clause review unavailable`; it does **not** simulate an AI result.
- **Supabase:** set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (the publishable `SUPABASE_KEY` is read-only), then apply `backend/supabase/migrations/0001_v2_schema.sql` and `0002_rls_hardening.sql`. Without credentials the data API reports `supabase_configured: false` and stores nothing.
- **Hosted vernacular TTS:** set `NEXT_PUBLIC_TTS_ENDPOINT` in `web/.env`; otherwise the browser device voice is used and labelled honestly.

See `docs/ENVIRONMENT.md` for every variable, default and failure mode.

---

## Verification

```bash
cd web
npm run typecheck
npm run lint
npm test                 # 89 tests
npm run build
node scripts/verify-m7-consistency.mjs --base=http://localhost:3000
node scripts/verify-m6-privacy.mjs --base=http://localhost:3000

cd ../backend
.venv/bin/python -m pytest -q          # 62 tests
.venv/bin/python scripts/export_golden_results.py
.venv/bin/python scripts/verify_gemini_live.py   # SKIPPED without a key
```

Visual/end-to-end evidence is in `web/artifacts/m1` … `web/artifacts/m9`. Audit logs are `docs/BUILD_LOG_M1.md` … `docs/BUILD_LOG_M9.md`; the consolidated result is `docs/FINAL_AUDIT.md`.

For a guided walkthrough use `docs/FACULTY_DEMO.md`.

---

## Architecture

| Layer | Location | Responsibility |
| :--- | :--- | :--- |
| UI | `web/src/app`, `web/src/components` | Next.js App Router, Tailwind, shadcn/ui, `motion/react`; warm editorial design from `DESIGN.md` |
| Deterministic client fallback | `web/src/lib/{math,comparison,receipt,survival,schemes,actions}.ts` | Audited pure mirrors; golden-vector parity with Python; never an LLM |
| Ingestion & privacy | `web/src/lib/{pii-scrubber,image-pii,pdf-text}.ts` | Local regex scrub, local OCR + redaction, PDF.js text and citations |
| API & orchestration | `backend/app/main.py`, `backend/app/services/audit.py` | Merged audit JSON, no arithmetic in routes |
| Pure Python finance | `backend/app/services/{loan_math,survival_math,scheme_math,finance_service}.py` | Net disbursal, IRR/APR, FOIR, survival, scheme EMI delta |
| Ingestion | `backend/app/services/{ingestion,regulatory,gemini,pii}.py` | PyMuPDF/pdfplumber coordinates, RBI checks, strict Gemini structured output, defence-in-depth PII scrub |
| Data | `backend/supabase/migrations/0001_v2_schema.sql`, `backend/app/services/data_store.py` | Anonymized benchmarks, four sourced scheme rules, expiring sanitized snapshots only |

No document bytes, raw KFS text or personal identifiers are stored. Gemini receives only locally sanitized text and a redacted image, with the document explicitly delimited as untrusted data.

---

## Production deployment (live)

- **Backend (Render):** https://arthacheck-backend.onrender.com — deployed from the root `render.yaml` blueprint on 26 November 2026; `/api/health` reported passing after deploy.
- **Frontend (Vercel):** deployed from the committed `web/` directory on 26 November 2026; `/api/backend/health` reported passing after deploy. The permanent production domain was not supplied, so it is recorded as `<your permanent production domain>` (a placeholder, not an invented URL) in `docs/DEPLOYMENT.md`.
- `web/vercel.json` pins `framework: nextjs` and the verified `outputDirectory: .next`. The Vercel project Root Directory must be `web`.

CLI workflow from the committed `web/` directory:

```bash
cd web
vercel link                                           # link this directory to the Vercel project
vercel env add BACKEND_API_URL production              # https://arthacheck-backend.onrender.com
vercel env add NEXT_PUBLIC_FINANCE_FALLBACK production  # true
vercel --prod                                         # deploy from web/ using web/vercel.json
```

Render is deployed from the repository-root `render.yaml` blueprint. Full step-by-step instructions, secret handling, rollback and verification commands are in `docs/DEPLOYMENT.md`.

---

## Limitations

- Gemini structured output is live-verified with `GEMINI_MODEL=gemini-3.5-flash` and the `gemini-3.5-flash-lite` fallback (`docs/GEMINI_LIVE_FIX.md`). Without a key the app still reports `semantic_unavailable`; no result is simulated. `gemini-2.5-flash` can return HTTP 404 for newer keys.
- Hosted Hindi/Kannada/Tamil TTS requires a provider endpoint; device voice is the labelled fallback.
- Supabase writes, RLS restrictions, anonymous-access denial and expired-session cleanup were verified live with synthetic rows (all removed afterwards). The data layer is optional at runtime and never stores raw documents.
- The in-process rate limiter is per instance; a shared store is needed before relying on it as a hard cap if Render is scaled horizontally.
- This is decision support, not financial, legal or credit advice. It never claims eligibility or approval.

---

## Legacy V1 (reference only)

`client/`, `server/`, root `package.json` scripts (`npm run dev`, `npm run seed`) and `docs/demo-script.md` describe the superseded V1 prototype (Vite/Express/SQLite, 15-scheme catalogue). The V2 specifications take precedence wherever they conflict. Do not use the legacy stack for V2 demonstration.
