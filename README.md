# ArthaCheck — Borrower-First Loan Auditor & Cashflow Survival Simulator

ArthaCheck helps borrowers understand what a loan **really** costs and whether the
EMI survives a bad month — before they sign. Two screens, zero friction:

1. **Loan X-Ray** — true cost on the cash actually received (True APR), RBI
   red-flag audit with PDF citations, and side-by-side KFS comparison.
2. **Pocket Reality** — FOIR debt-load meter, 3-state monthly survival
   (planned / real-world / shock), a live stress sandbox, and contextual next
   steps (negotiation message, government scheme comparison, shareable verdict).

**Live demo:** https://arthacheck.vercel.app

![Loan X-Ray with sample figures](docs/screenshots/loan-xray-sample.png)
![Loan truth receipt](docs/screenshots/loan-truth-receipt.png)
![Pocket Reality budget screen](docs/screenshots/pocket-reality-budget.png)

> Screenshots use the built-in synthetic sample offer (₹1,00,000 · ₹5,000 EMI ·
> 24 months). No personal data.

---

## Problem

Loan offers quote an advertised rate on the sanctioned amount, while processing
fees, GST, insurance and stamp duty quietly shrink the cash a borrower actually
receives. Paper budgets assume nothing goes wrong, so a single emergency can
bounce an EMI and damage a CIBIL score. ArthaCheck closes both gaps with
auditable math, not advice.

## Capabilities

- **True APR receipt** — net disbursal, total payback, haircut bar and the
  rupee impact of every deduction.
- **RBI red-flag audit** — hardcoded checks (quote-validity window, cooling-off
  disclosure, unstated charges) plus strict-schema LLM clause review; every flag
  carries a clause quote, rupee impact and a working "See in PDF" citation.
- **KFS Diff** — compare two offers side by side.
- **FOIR meter + 3-state survival** — Safe / Tight / Danger thresholds with
  planned, real-world (+15% UPI drift) and shock-month projections.
- **Stress sandbox** — income/expense sliders with presets
  (Bike Repair ₹3k · Medical ₹5k · Festival ₹8k), plus a 10%-pay-drop mode.
- **Contextual actions** — negotiation message, four-scheme government credit
  comparison (PM Mudra, PMEGP, PM SVANidhi, PMAY), shareable verdict card.
- **Privacy-first ingestion** — PDF.js rendering with bounding-box citations and
  a local-first PII scrubber (name, PAN, Aadhaar, phone, account number) that
  strips identifiers **in the browser, before any network call**.

All financial arithmetic is deterministic Python. AI only reads, extracts,
explains and translates — never computes.

## Architecture

```
┌─────────────┐   same-origin    ┌──────────────────┐
│  web/       │   /api/backend/* │  backend/        │
│  Next.js 16 │ ───────────────▶ │  FastAPI         │
│  App Router │                  │  deterministic   │
│  + Tailwind │   in-browser PII │  math + strict   │
│  shadcn/ui  │   scrub + OCR    │  Gemini / Supa-  │
│  motion     │                  │  base (optional) │
└─────────────┘                  └──────────────────┘
```

| Layer | Location | Responsibility |
| :--- | :--- | :--- |
| UI | `web/src/app`, `web/src/components` | Next.js App Router, Tailwind, shadcn/ui, `motion/react` |
| Client math fallback | `web/src/lib/*.ts` | Audited pure mirrors with golden-vector parity; labelled, never an LLM |
| Ingestion & privacy | `web/src/lib/{pii-scrubber,image-pii,pdf-text}.ts` | Local regex scrub, local OCR + redaction, PDF.js text + citations |
| API & orchestration | `backend/app/main.py`, `backend/app/services/audit.py` | Merged audit JSON; no arithmetic in routes |
| Pure finance | `backend/app/services/{loan_math,survival_math,scheme_math,finance_service}.py` | Net disbursal, IRR/APR, FOIR, survival, scheme EMI delta |
| Document AI | `backend/app/services/{ingestion,regulatory,gemini,pii}.py` | PyMuPDF/pdfplumber coordinates, RBI checks, strict Gemini structured output |
| Data (optional) | `backend/supabase/migrations/`, `backend/app/services/data_store.py` | Anonymized benchmarks, sourced scheme rules, expiring sanitized snapshots |

## Technology stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui,
  `motion/react`, Tesseract.js (vendored WASM under `web/public/` for offline OCR)
- **Backend:** Python 3.14, FastAPI, Pydantic, PyMuPDF, pdfplumber,
  google-genai (Gemini structured outputs), Supabase/PostgreSQL (optional)
- **Verification:** Vitest (web) + pytest + hypothesis (backend), Playwright
  evidence harnesses under `web/scripts/verify-*.mjs`

## Quick start

Requirements: Node 22+, Python 3.11+.

```bash
# Frontend dependencies (from the repository root of this checkout)
cd web && npm ci && cd ..

# Backend dependencies
cd backend && python -m venv .venv && .venv/bin/pip install -r requirements.txt
# test-only extras:
.venv/bin/pip install "pytest>=8.3" "httpx>=0.28" "hypothesis>=6.112"
cd ..

# Terminal 1 — FastAPI on http://localhost:8000
cd backend && .venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Next.js on http://localhost:3000
cd web && npm run dev
```

Open http://localhost:3000. The Next.js rewrite `/api/backend/* →
http://localhost:8000/api/*` is configured from `BACKEND_API_URL`
(see `web/.env.example`).

If the backend is not running, the UI falls back to its explicitly labelled
local TypeScript mirror (golden-vector parity verified). Set
`NEXT_PUBLIC_FINANCE_FALLBACK=false` to disable that fallback.

### Optional services

- **Gemini clause auditing:** copy `backend/.env.example` to `backend/.env` and
  set `GEMINI_API_KEY`. Never commit `.env`. Without a key the app reports
  `semantic_unavailable`; no result is simulated.
- **Supabase:** set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then apply
  `backend/supabase/migrations/0001_v2_schema.sql` and
  `0002_rls_hardening.sql`. Without credentials the data API reports
  `supabase_configured: false` and stores nothing.
- **Hosted vernacular TTS:** set `NEXT_PUBLIC_TTS_ENDPOINT`; otherwise the
  device voice is used and labelled honestly.

Every variable, default and failure mode is documented in
[`docs/ENVIRONMENT.md`](docs/ENVIRONMENT.md).

## Verification (current counts)

```bash
cd web
npm run typecheck   # tsc --noEmit, clean
npm run lint        # eslint, clean
npm test            # 122 tests across 25 files, passing
npm run build       # production build, clean

cd ../backend
.venv/bin/python -m pytest -q          # 90 tests, passing
.venv/bin/pip install pip-audit && .venv/bin/pip-audit -r requirements.txt --desc  # no known vulnerabilities
```

Representative flows (sample offer → receipt → budget deep-link) are verified
against the production build with Playwright; `web/scripts/verify-*.mjs`
harnesses cover KFS Diff headers, privacy labelling, finance consistency,
motion and trust passes.

## Privacy & security

- PII is scrubbed locally in the browser before any upload; the backend
  defence-in-depth scrubber re-checks server-side.
- Gemini receives only sanitized text plus a redacted image, with the document
  explicitly delimited as untrusted data.
- Raw uploads auto-delete; shared verdict images never show salary figures.
- Security policy and reporting: [`SECURITY.md`](SECURITY.md). Latest review:
  [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md).

## Known limitations

- Gemini structured output is live-verified with `GEMINI_MODEL=gemini-3.5-flash`
  (plus the `-lite` fallback). Without a key the app reports
  `semantic_unavailable`; no result is simulated.
- Hosted Hindi/Kannada/Tamil TTS needs a provider endpoint; device voice is
  the labelled fallback.
- The data layer is optional at runtime and never stores raw documents.
- The in-process rate limiter is per instance; a shared store is needed before
  relying on it as a hard cap under horizontal scaling.
- This is decision support, not financial, legal or credit advice. It never
  claims eligibility or approval.

## Documentation

Start with [`docs/README.md`](docs/README.md) — the index of specifications,
operations guides and reference material. Contributor workflow:
[`CONTRIBUTING.md`](CONTRIBUTING.md). Release history:
[`CHANGELOG.md`](CHANGELOG.md).

## Deployment (live)

- **Frontend (Vercel):** https://arthacheck.vercel.app — deployed from the
  `web/` directory (project Root Directory = `web`).
- **Backend (Render):** FastAPI service deployed from the repository-root
  `render.yaml` blueprint (`rootDir: backend`).

Full procedure, secrets handling, rollback and verification:
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
