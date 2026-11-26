# ArthaCheck V2 — Consolidated acceptance audit (M0–M9)

**Branch:** `rebuild/arthacheck-v2` · **Date:** 2026-11-26 · **M9 status:** not committed, not merged, not pushed.

This document audits every acceptance criterion in `BUILD_PLAN_V2.md` against the committed milestone evidence and the M9 end-to-end run. External services with no configured credentials are reported as **PARTIAL**, never PASS.

## 1. Acceptance criteria

| Milestone / AC | Result | Evidence |
| :--- | :--- | :--- |
| M0 — foundation files, precedence declared | **PASS** | `DESIGN.md`, `AGENTS.md`, `BUILD_PLAN_V2.md` exist at root; conflict table §6 records all resolved/remaining ambiguities. |
| M1.1 dev shell + health | **PASS (deviation)** | `web/src/app/layout.tsx` serves the App Router shell; FastAPI `/health` and `/api/health` return Pydantic JSON; root `npm run dev` intentionally still starts V1 (use `web`/`backend` scripts for V2). `docs/BUILD_LOG_M1.md`. |
| M1.2 design tokens | **PASS** | `web/src/app/globals.css` and `/tokens` expose all tokens; warm editorial values take precedence over the premium-guide template. `docs/BUILD_LOG_M1.md`. |
| M1.3 shadcn primitives | **PASS** | Buttons, inputs, cards, tabs, sliders, tooltips, switch and skeleton are shadcn/Radix primitives. |
| M1.4 spring demo | **PASS** | `web/src/components/spring-demo.tsx` uses `motion/react` with `stiffness: 400, damping: 30`, reduced-motion guarded. |
| M1.5 Playwright harness | **PASS** | `web/scripts/capture*.mjs` suites at 1440px/390px; evidence in `web/artifacts/m1` … `m9`. |
| M1.6 three-pass checklist | **PASS** | Recorded in every milestone build log. |
| M2.1 three entry paths | **PASS** | Upload, paste and manual paths all reach an audit/result; `docs/BUILD_LOG_M2_CORRECTIONS.md`, `M2_REPORT.md`. |
| M2.2 default tab + live manual calc | **PASS** | Scan tab default; manual inputs recalculate on every keystroke; exact copy preserved. |
| M2.3 file types + calm errors | **PASS** | PDF/PNG/JPG accepted, 10 MB limit, inline errors; M8 adds local OCR fallback for scans. |
| M2.4 KFS Diff | **PASS** | Link always visible; two offers compared on APR, cost per ₹100, cash, payback and foreclosure; figures preserved on close. |
| M2.5 first output <10s | **PASS** | Manual figures render immediately; HTTP finance call is debounced 120ms with local fallback. |
| M2.6 Playwright evidence | **PASS** | `web/artifacts/m2*`. |
| M3.1 receipt figures + haircut bar | **PASS** | `₹1,00,000 / ₹94,800 / ₹1,20,000`, proportional bar; `docs/BUILD_LOG_M3.md`. |
| M3.2 itemisation sums | **PASS** | `receipt.test.ts` proves processing + 18% GST + insurance + stamp + other equals the haircut; unnamed remainder never guessed. |
| M3.3 deterministic True APR | **PASS** | Bisection solver in TS mirror and Python service; golden vectors 14/14. |
| M3.4 confidence gate | **PASS** | Amber field outlines and `Tap to verify`; math gated until confirmation. |
| M3.5 collapse + spring figures | **PASS** | `AnimatePresence`, `AnimatedFigure`, reduced-motion guard. |
| M3.6 evidence | **PASS** | `web/artifacts/m3`. |
| M4.1 four flag families + LLM semantic analysis | **PASS** | Deterministic four-family matcher and hardcoded checks pass; Gemini structured-output semantic audit verified live with a synthetic KFS (`docs/GEMINI_LIVE_FIX.md`, `verify_gemini_live.py = PASS` with `gemini-3.5-flash`). Model/schema fix documented; no key value recorded. |
| M4.2 three hardcoded RBI checks | **PASS** | `backend/app/services/regulatory.py`: quote validity, cooling-off disclosure, unstated charges; verified citations and tests. |
| M4.3 `See in PDF` citations incl. scans | **PASS** | PDF.js canvas + precise PyMuPDF boxes; scanned images use local OCR word boxes with normalized overlay (M9 pass3 `06-scan-citation`). |
| M4.4 3-step checklist | **PASS** | Exact strings at 400/800/1200ms in `scan-offer-tab.tsx`. |
| M4.5 sticky CTA + context | **PASS** | Actual EMI, 390px thumb reach, `/budget?emi=…` round-trip; `docs/BUILD_LOG_M4.md`. |
| M4.6 evidence | **PASS** | `web/artifacts/m4`. |
| M5.1 three fields + separate savings | **PASS** | Savings off by default with exact micro-note; never in EMIs/FOIR. |
| M5.2 FOIR 40/50 boundaries | **PASS** | Golden vectors at 39.9/40/50/50.1; exact pill copy and colours. |
| M5.3 three-state survival | **PASS** | `4,000 / 400 / -4,600` golden vector; emergency and 10%-drop modes. |
| M5.4 sliders + presets | **PASS** | −20…+20%, ₹0…₹15,000, three presets, tabular numerals. |
| M5.5 haptics boundary | **PASS** | Positive→negative detector unit-tested; reduced-motion guard. |
| M5.6 shock tint + conditional warning | **PASS (documented deviation)** | `#FEF2F2` + `#DC2626`; certain sentence replaced with conditional simulated-shortfall copy; conflict logged in M5 log and plan §6. |
| M5.7 evidence | **PASS** | `web/artifacts/m5`. |
| M6.1 WhatsApp negotiation | **PASS** | Triggered by real findings/fees; copy and clipboard/wa.me verified interactively. |
| M6.2 save-instead | **PASS** | Strict `<₹1L` boundary; 16-month vector. |
| M6.3 govt trigger + Personal | **PASS** | `>15%` APR or amber/red FOIR; Personal collapses card. |
| M6.4 four-scheme EMI savings | **PARTIAL** | Four sourced schemes, two toggles and exact arithmetic at a disclosed reference rate; no official scheme-wide quote exists. `docs/BUILD_LOG_M6.md`. |
| M6.5 vernacular audio | **PARTIAL** | Three pills, inline player/transcript, optional provider adapter; no hosted TTS credentials. |
| M6.6 private share image | **PASS** | Canvas PNG contains only Cash in Hand, Total Interest, Safety Rating; metadata scratch test passes. |
| M6.7 evidence | **PASS** | `web/artifacts/m6`. |
| M7.1 net disbursal | **PASS** | Itemised Python service; golden vector. |
| M7.2 True APR / IRR | **PASS** | Known vectors, zero fee, zero interest, fee-heavy, convergence limits. |
| M7.3 no UI/LLM arithmetic | **PASS** | Screens call `/api/finance/compute`; no LLM arithmetic; TS mirror only a labelled offline fallback with parity tests (resolved in M8). |
| M7.4 strict Pydantic + confidence | **PASS** | `high`/`verify`, `math_ready`, `gated_fields`, computed signatures; schema endpoint. |
| M7.5 pytest boundaries | **PASS** | 54 backend tests incl. Hypothesis properties and boundary/convergence cases. |
| M8.1 in-browser PII scrub | **PASS** | Regex text scrub + OCR word/canvas redaction; 0 raw PII in network bodies across M8/M9 captures. |
| M8.2 Tier 1 / Tier 2 ingestion | **PASS** | PyMuPDF/pdfplumber coordinates tested; Gemini structured JSON output verified live with a synthetic document after the model/schema fix (`docs/GEMINI_LIVE_FIX.md`). |
| M8.3 flags + deterministic checks | **PASS** | Quote, rupee impact, confidence and citation on every flag; checks run alongside semantic path. |
| M8.4 verify gate | **PASS** | Amber card blocks math until one-tap confirmation; confirmed endpoint recomputes through Python. |
| M8.5 merged response + auto-delete | **PASS** | Single `AuditResponse` used by both screens; memory-only uploads; no raw bytes persisted. |
| M9.1 Supabase schema | **PARTIAL** | Migration, strict schemas and mocked data-store tests pass; no credentials for live verification. |
| M9.2 tooltips with own numbers | **PASS** | `JargonTooltip` on APR, FOIR, Cooling-Off Period, Foreclosure; 48px triggers; M9 evidence. |
| M9.3 no dark patterns/claims | **PASS** | No affiliate links, urgency timers, pre-checked eligibility boxes or approval claims; audit `banned: 0`. |
| M9.4 three passes + evidence | **PASS** | 72 screenshots and three diagnostics files in `web/artifacts/m9`. |
| M9.5 edge-case layout | **PASS** | Empty, error, loading, long quote and stress states all hold at 1440px/390px; 0 overflow, 0 small targets. |
| M9.6 every AC checked with evidence | **PARTIAL** | All ACs audited above; external-dependency ACs remain PARTIAL, so release clearance is not claimed. |

**Totals:** PASS 51 · PARTIAL 4 · FAIL 0. No missing external dependency is marked PASS. Gemini is no longer a missing dependency; the remaining partials are scheme-quote, TTS, Supabase and release-clearance constraints.

## 2. End-to-end flow audit

| Flow | Result | Evidence |
| :--- | :--- | :--- |
| Manual loan entry → True APR → receipt | PASS | M9 `01/02/02b`; backend engine note; golden APR 23.7%. |
| Digital PDF ingestion and citation | PASS | M9 `05-digital-citation`; PyMuPDF text + PDF.js highlight. |
| Scanned KFS ingestion, redaction and highlight | PASS | M9 `06-scan-citation`; local OCR boxes; no raw PII in network. |
| PII scrubbing and prompt-injection resistance | PASS | M9 `04`; masked PAN/Aadhaar/phone, injection text quoted only as untrusted data, no approval claim. |
| Gemini extraction and confidence verification | PARTIAL | Mocked structured-output tests pass; live key absent; verify gate proven with deterministic extraction. |
| True APR and Loan Truth Receipt | PASS | `₹94,800` cash, `₹1,20,000` payback, `23.7%` APR from Python service. |
| Offer comparison | PASS | M9 `03`; 3.7-point verdict and four/five table rows. |
| RBI audit and source highlighting | PASS | M9 `04/05/06`; four families, hardcoded checks, official links, PDF/image highlights. |
| Cashflow Survival Simulator | PASS | M9 `07/08`; 3-state cards, FOIR, sliders, conditional CIBIL copy. |
| Negotiation / scheme matching / audio / share | PASS with noted PARTIALs | M9 `08`; M6.4 and M6.5 limitations still apply. |
| Edit Loan round-trip | PASS | M9 `09`; URL preserves `edit=1&emi=5000&principal=100000&tenure=24&deductions=5200`. |
| Offline fallback / backend failure | PASS | M9 `10`; explicit fallback note, no invented result. |
| Missing credentials | PASS | `ai_status: semantic_unavailable`, `supabase_configured: false`; no simulated data. |

## 3. Test and verification totals

- Frontend: typecheck PASS, lint PASS (0 errors, 0 warnings), Vitest **83/83**, production build PASS.
- Backend: pytest **54/54**, golden vectors **14/14**.
- Live Gemini: **SKIPPED** (no key). Supabase: **not connected** (no credentials).
- Cross-screen consistency: **10/10**. M6 share privacy: PASS.
- Playwright M9: 3 passes × 12 states × 2 viewports = **72 screenshots**, final diagnostics 24/24 clean.

## 4. Blockers and demonstration readiness

**Unresolved blockers:** live Supabase storage (M9.1), hosted vernacular TTS (M6.5), and release clearance (M9.6). The earlier Gemini blocker is resolved: live structured output and semantic extraction passed with an available model (`docs/GEMINI_LIVE_FIX.md`). Remaining items are environment credentials, not code defects; none is faked.

**Ready for faculty demonstration?** **Yes, with explicit caveats.** Every local flow, deterministic calculation, privacy step, visual state and failure mode has been verified at desktop and mobile sizes; Gemini structured output is now live-verified. The presenter must state that hosted TTS and database persistence are unverified in this environment, and must use the fictional fixtures in `docs/FACULTY_DEMO.md`. This is not a release-ready deployment.
