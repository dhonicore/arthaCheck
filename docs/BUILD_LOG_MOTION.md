# Build log — motion pass completion and external KFS scan baseline

Branch: `enhancement/apr-card-motion`. Date: 2026-11-28. No commit, push, merge or deploy.
All uncommitted document-intelligence, extraction, performance and finance fixes were preserved.

## Application-wide motion (motion/react)

Completed work retained: `web/src/lib/motion-presets.ts` (screen/panel/press/drawer/expand
variants, firm springs, 350 ms duration ceiling, stagger), screen transitions and
`AnimatePresence` in `loan-xray-screen.tsx`, motion on 15 components, and the existing
3D APR card + shared-element `layoutId="loan-truth-apr-card"` (unchanged).

Fixes made in this pass:

- `screenVariants` exit sets `pointerEvents: "none"` — an exiting `motion.main` created
  with `mode="popLayout"` stayed mounted at `position: absolute` for ~600 ms and
  swallowed clicks on the incoming receipt view (the "See the breakdown" button was
  unclickable). Incoming views are now interactive immediately.
- `pressMotion` keeps its prop shape on server and client and only goes inert under
  reduced motion, removing a React hydration mismatch (`tabindex` differences) on
  every press-animated button.
- Added SSR-safe `useReducedMotionSafe()` in `motion-presets.ts` and used it for screen
  transitions. Reduced motion now renders no-op variants (`opacity: 1`) from the first
  frame instead of a one-frame flash at `opacity: 0`, with no hydration warning.
- `ui/slider.tsx` forwards `aria-label` to the Radix thumb so `Income Change` and
  `Unexpected Monthly Expense` sliders have accessible names for keyboard users.
- ClauseViewer cancels stale `page.render()` tasks, removing a false "could not be
  rendered" error during document evidence playback.

Verification: `node web/scripts/verify-motion.mjs` — **47/47 checks PASS**, 9 scenarios,
0 console errors, 0 horizontal overflow. Coverage: tab crossfade + sliding indicator,
screen crossfade + layout stability, press compression/release, expand/collapse,
real document audit → findings → drawer open **and close** → receipt, budget slider
figure tween, reduced motion (tab, screen), mobile, dark mode, mobile dark drawer.
Diagnostics: `web/artifacts/motion/report.json`. Videos: `web/artifacts/motion/01-tab-switch.webm`,
`02-receipt-flow.webm`, `03-press.webm`, `04-drawer.webm`, `05-budget.webm`,
`06-reduced-motion.webm`, `07-mobile.webm`, `08-dark-mode.webm`, `09-mobile-dark-drawer.webm`.
Stale interrupted-run recordings (`page@*.webm`, 0-byte files) are removed by the script.

## External KFS scanning performance (actual document, no mocks)

Document: `ArthaCheck_Sample_KFS_Axis_Bank_Reference.pdf` (repo root and `~/Downloads`,
identical SHA-256 `5821a286…cc9c`, 3 pages). Uploaded through Playwright into the running
Next.js dev server and real FastAPI + Gemini backend; no built-in sample or mocked API
was substituted.

| Phase | Cold | Warm |
| :--- | ---: | ---: |
| Client PDF.js extraction + local PII scrub | 246 ms | 279 ms |
| Backend audit (incl. Gemini structured output) | 2,961 ms | 2,500 ms |
| Render to visible field-review card | 127 ms | 93 ms |
| **Upload → visible results** | **3,335 ms** | **2,872 ms** |

Before the fixes the same upload took **16,887 ms cold / 16,386 ms warm** (~5.7× slower).
Measured bottleneck: configured `gemini-3.5-flash` took 17.17 s for the same payload while
`gemini-3.5-flash-lite` took 1.99 s. The fast model is now the default (`backend/app/core/config.py`).
Other fixes: number-typed money fields (paise preserved), quote-grounded extraction with
locally labelled fallback, generic label/value parsing (`INR`/bare figures, two-column fee
rows), whole-rupee normalisation at the finance API boundary, and prompt rules that forbid
derived/subtotal figures for named fees.

Extracted and verified: principal ₹100,000; rate 15%; EMI ₹4,848.66; tenure 24 months;
processing fee ₹2,000; GST ₹360 (derived from the fee); insurance ₹1,200; stamp duty ₹300;
upfront deductions ₹3,860; net disbursement ₹96,140; annualised IRR 19.0509% (displayed
19.1%). Deductions and other charges remain one-tap `Verify` when their quote is a subtotal.
Privacy held: the request carried only scrubbed text (`digital_pdf_text`, 5,121 chars),
no `pdf_base64`; the citation viewer rendered the PDF canvas with a highlighted box.

### Known limitation — whole-rupee backend precision

`docs/FINANCE_CONTRACT.md` defines money as whole Indian rupees and the Python finance
engine (`LoanInput.emi`, golden vectors) accepts integers only. Extracted EMI paise are
preserved in the review UI (₹4,848.66), but the authoritative backend call normalises at
the boundary to ₹4,849, giving `true_apr = 19.0581%`; the local engine using exact paise
gives 19.0509%. Both round to the document's ≈19.05% at one decimal. This is intentional
and is not changed here: altering engine precision would invalidate the golden vectors.
Decimal EMIs no longer cause a 422 — the boundary rounds half-up before `/finance/compute`.

## Test results

- Frontend: `npm test` — 23 files / 118 tests PASS; `npm run typecheck` PASS;
  `npm run lint` PASS; `npm run build` PASS (Next 16.4.6 Turbopack).
- Backend: `pytest -q` — 67 tests PASS (includes `test_m8_extraction_grounding.py`).
- Live Gemini check: PASS (`gemini-3.5-flash-lite`, PII not sent).

## Production deployment (release)

Release commit: `58401611ca94055a9e3cc75de68666159e9f97e8` — `fix: reconcile deductions against disclosed fees; complete motion push`. Pushed to `origin/rebuild/arthacheck-v2` (fast-forward from `8716749`, nothing lost). Local and remote commit hashes match.

- Production/integration branch: `rebuild/arthacheck-v2` (pinned by root `render.yaml`; Vercel imports this branch per `docs/DEPLOYMENT.md`).
- Render backend (FastAPI): https://arthacheck-backend.onrender.com — **live**, `GET /api/health` → HTTP 200 `{"status":"ok"}`. `GET /api/data/status` → `supabase_configured: true`. `GET /api/data/schemes` → four scheme rules. CORS headers present (`access-control-allow-credentials`, `access-control-allow-methods`). Auto-deploys on push to `rebuild/arthacheck-v2`.
- Vercel frontend (Next.js): production domain **not available** — `docs/DEPLOYMENT.md` records it as a placeholder ("no real domain was provided, so none is invented") and this workspace did not independently verify the live URL. No Vercel CLI/auth access is available, so the hosted frontend **could not be verified**. Frontend auto-deploys on push to `rebuild/arthacheck-v2` if the Vercel–GitHub integration is connected.
- Gemini: production `GEMINI_MODEL` remains `gemini-3.5-flash` per `docs/DEPLOYMENT.md` §2; the client retries 404/503/timeout across `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3-flash-preview`. No secret committed; `GEMINI_API_KEY`, `SUPABASE_*` and `CORS_ORIGINS` are Render/Vercel dashboard env vars (`sync: false`), not in Git.
- No new features, no redesign, no merge into `main`. No raw uploads or `.env` committed.

Rollback procedure (`docs/DEPLOYMENT.md` §6):
- Frontend: Vercel **Deployments → Promote to Production** on a previous deployment.
- Backend: Render **Deploy → rollback** to a previous build.

### Live Gemini extraction consistency (6 runs, external Axis Bank KFS PDF)

All 6 independent live Gemini extractions returned identical, correct values:

| Field | Value | Confidence |
| :--- | :--- | :--- |
| Principal | ₹1,00,000 | high |
| Interest rate | 15% | high |
| EMI | ₹4,848.66 | high |
| Tenure | 24 months | high |
| Processing fee | ₹2,000 | high |
| Insurance | ₹1,200 | high |
| Stamp duty | ₹300 | high |
| Upfront deductions | ₹3,860 | verify |
| Net disbursement | ₹96,140 (receipt) | — |
| Annualised IRR | 19.05% (≈19.1% displayed) | — |

Mean backend audit time ≈2.3s per run (down from ~16s before the model fix). Deductions is
`verify` because it is reconciled against disclosed fees and net disbursement and requires
one-tap user confirmation — never marked confident when evidence conflicts.

### Playwright workflow verification (5 major workflows)

All PASS against the live dev server + real backend:

1. **Scan → verify → confirm → receipt** (release blocker): deductions reconciles to ₹3,860
   (`Verify`, not confident); receipt shows cash in hand ₹96,140 and True APR 19.1%.
2. **Sample offer → manual entry → receipt**: receipt renders with sample figures.
3. **KFS Diff**: comparison panel opens.
4. **Budget / pocket reality**: page loads, Income Change slider moves and retweens figures.
5. **Confirmation gate**: deductions stays `Verify` until the user confirms.

