# ArthaCheck V2 — Build Plan

**Status:** M0–M1 implemented on `rebuild/arthacheck-v2` (no commit); M2+ not started. See `docs/BUILD_LOG_M1.md` for evidence and AC verification.
**Branch:** `rebuild/arthacheck-v2` (created from `main` @ `fb448d4`).
**Authority:** `docs/PRODUCT_SPEC.md` > `docs/UI_UX_SPEC.md` > `docs/PREMIUM_UI_GUIDE.md` (workflow only). Supersedes `BUILD_PLAN.md`, `docs/PRODUCT_DESIGN.md` and the V1 `README.md` wherever they conflict.
**Governance:** `DESIGN.md` (visual contract) and `AGENTS.md` (enforcement). No feature removal or substitution.

---

## 1. Non-negotiable constraints

- **Two-screen experience only.** Screen 1 = zero-friction Loan X-Ray; Screen 2 = Pocket Reality & Live Stress Sandbox. No upfront budget form.
- **Firewalled math.** LLMs read/extract/explain/translate; deterministic Python code performs 100% of financial calculations. Zero AI in arithmetic.
- **Client-side PII redaction** before any network transmission; low-confidence fields are amber and `verify`-gated before math.
- **Stack:** Next.js App Router + TypeScript + Tailwind + shadcn/ui + `motion/react` + PDF.js; FastAPI + Pydantic + PyMuPDF/pdfplumber + Gemini structured outputs + deterministic math + Supabase + Bhashini/Sarvam/Edge TTS.
- **Three-pass UI workflow** and **Playwright visual checks at 1440px and 390px** after every pass for every major view.
- All money uses tabular numerals and Indian grouping; all figures trace to inputs; no approval/eligibility/advice claims.

---

## 2. Milestones

### M0 — Foundation and governance (COMPLETE in this phase)

- [x] Switch to `rebuild/arthacheck-v2`.
- [x] Read all three new specs completely; declare precedence over V1 docs.
- [x] Create `DESIGN.md` from the exact UI/UX specification.
- [x] Create `AGENTS.md` enforcing specs, stack, three passes and Playwright checks.
- [x] Prepare this `BUILD_PLAN_V2.md` with per-feature acceptance criteria and code-reuse map.
**AC-M0:** All three files exist at repo root; no application code, package installs or commits occurred; conflicts are logged in §6.

### M1 — Scaffold, design tokens and quality harness

Scope: Next.js App Router + TypeScript + Tailwind + shadcn/ui + `motion/react`; FastAPI app with Pydantic schemas, health endpoint, CORS and Supabase client; PDF.js client dependency; Playwright configured for 1440px/390px screenshots; pytest configured; exact design tokens from `DESIGN.md` wired into Tailwind/shadcn CSS variables.
**AC-M1.1** `npm run dev` serves a blank App Router shell; `uvicorn`/FastAPI serves `/health`.
**AC-M1.2** Tailwind theme exposes every spec token and radius/shadow; a token demo page uses them (no invented colours/fonts).
**AC-M1.3** shadcn/ui is initialised and used for all primitives; no hand-rolled buttons/dialogs/inputs.
**AC-M1.4** `motion/react` is installed and a spring demo uses `stiffness: 400, damping: 30`.
**AC-M1.5** Playwright scripts capture and inspect screenshots at **1440px and 390px**; evidence directory documented.
**AC-M1.6** Three-pass workflow recorded as a repeatable checklist in the build log.

### M2 — Screen 1 entry paths (product §2.1, UI §3)

Scope: top nav with wordmark + `Local PII Scrubbing Active` privacy pill; centred hero card with segmented switcher; Tab A `Scan Loan Offer` default with dashed-indigo dropzone for KFS PDF / WhatsApp screenshot / pasted SMS and the `+ Compare 2 offers side-by-side (KFS Diff)` link; Tab B `I Only Have Rough Numbers` with `Loan Amount`, `Monthly EMI`, `Tenure in Months` and instant live calculation; KFS Diff Mode for two offers.
**AC-M2.1** Three entry paths (upload, paste, manual) each reach an audit result without any income/budget question.
**AC-M2.2** Tab A is default; exact dropzone and link copy; Tab B recalculates on every keystroke.
**AC-M2.3** Dropzone accepts digital KFS PDFs, scanned images and pasted text; invalid files give calm inline errors.
**AC-M2.4** KFS Diff Mode accepts two offers and compares Net Cash, True APR and Foreclosure penalties side by side (UI link always visible per UI spec).
**AC-M2.5** First meaningful audit output appears within 10 seconds of a valid manual entry (product vision).
**AC-M2.6** Playwright evidence at 1440px and 390px after each of the three passes.

### M3 — Loan Truth Receipt card (product §2.1, UI §3)

Scope: collapse entry zone to compact bar; haircut bar (`Cash Credited to Your Bank` vs `Upfront Deductions Shaved Off`, amber segment expandable to Processing Fee + 18% GST + Bundled Insurance); two-column `Total You Pay Back` / `True APR` with badge when significantly above advertised rate; Confidence Verification Pill (`Tap to verify`, amber outline) on low-confidence fields.
**AC-M3.1** Receipt shows Sanctioned Amount, Actual Cash Credited and Total Amount Repaid with the haircut bar to scale.
**AC-M3.2** Expanding deductions itemises processing fee, 18% GST, bundled insurance and other charges; sum equals the haircut.
**AC-M3.3** True APR computed by deterministic IRR solver from net disbursal; badge appears when it significantly exceeds advertised rate.
**AC-M3.4** Every low-confidence field shows amber outline + `Tap to verify`; math is blocked until confirmed (no silent trust).
**AC-M3.5** Entry zone collapses smoothly; figures spring-interpolate, respecting reduced motion.
**AC-M3.6** Playwright evidence at 1440px and 390px after each pass.

### M4 — RBI Red-Flag Audit + scanning choreography (product §2.1/§3, UI §3/§6)

Scope: 2–4 severity-sorted alert cards (left accent bar, plain-English headline, one-sentence rupee explanation) for Bundled Insurance Trap, Penal Charge Abuse, Foreclosure & Lock-In, Cooling-Off Escape Hatch; `See in PDF` -> bottom sheet (mobile) / split-screen drawer (desktop) with the actual page and translucent-indigo bounding-box highlight; 3-step scanning checklist (0.4s/step, exact strings); sticky CTA `Check If My Monthly Budget Can Handle ₹…/mo →`.
**AC-M4.1** All four flag families are detected via LLM semantic analysis **plus** hardcoded checks; each carries a clause quote, rupee impact and severity.
**AC-M4.2** Hardcoded checks cover 3-working-day quote validity, cooling-off window disclosure and absence of unstated charges.
**AC-M4.3** `See in PDF` opens the correct mechanism per breakpoint and highlights the exact cited clause with coordinates.
**AC-M4.4** Scanning checklist shows the three exact strings in order at ~0.4s per step (no generic spinner).
**AC-M4.5** Sticky CTA uses the actual EMI, is thumb-reachable at 390px, and navigates to Screen 2 with the loan context intact.
**AC-M4.6** Playwright evidence at 1440px and 390px after each pass.

### M5 — Screen 2 inputs, FOIR and 3-state survival (product §2.2/§5, UI §4)

Scope: pinned context pill `Testing New Loan: ₹…/mo EMI` + `[Edit Loan]`; three fields with Indian comma formatting and `±₹1,000` steppers; `Include Planned Savings` toggle off/separate with exact micro-note; FOIR meter with three zones and exact status-pill copy; three survival cards (`Planned`, `Real-World +15% UPI`, `Shock`) with exact copy and `#FEF2F2` shock tint; stress sliders (`-20%…+20%`, `₹0…+₹15,000`) with preset chips, 60fps updates and 10ms haptics on positive→negative crossing.
**AC-M5.1** Three fields + toggle only; savings excluded by default and visibly separate from EMIs.
**AC-M5.2** FOIR = (existing EMI + new EMI) / net monthly salary × 100; pill and gauge change at exactly 40% and 50% with specified colours/copy.
**AC-M5.3** Survival cards implement `S_planned = Salary − (Expenses + EMIs + Savings)`, `S_real = S_planned − 0.15 × Expenses`, `S_shock = S_real − ShockBuffer` (default ₹5,000 emergency; 10%-pay-drop mode also available).
**AC-M5.4** Sliders update all three cards live at 60fps; digits stay aligned (tabular numerals); presets `Bike Repair ₹3k`, `Medical ₹5k`, `Festival ₹8k` work.
**AC-M5.5** Haptic fires only on the positive→negative boundary and only on supporting browsers; reduced-motion disables non-essential effects.
**AC-M5.6** Shock card uses `#FEF2F2`, danger `#DC2626`, and the exact CIBIL warning sentence.
**AC-M5.7** Playwright evidence at 1440px and 390px after each pass.

### M6 — Contextual exit and action modules (product §2.2, UI §5)

Scope: WhatsApp negotiation/cancellation card; Save-Instead counterfactual; government credit escape hatch; family verdict card and vernacular audio; privacy-safe share image.
**AC-M6.1** Negotiation card appears only with negotiable fees, bundled insurance or active cooling-off; copy uses exact rupee figures; `Copy Message` and `Open in WhatsApp` work.
**AC-M6.2** Save-Instead appears for loans `< ₹1,00,000` and states how many months of saving the EMI buys the item outright without interest.
**AC-M6.3** Govt matcher appears **only** when True APR `> 15%` or FOIR Amber/Red; shows the one question with four pills; `Personal` collapses and hides the card.
**AC-M6.4** Other pills reveal two Yes/No toggles and a side-by-side comparison with exact monthly EMI savings for **PM Mudra, PMEGP, PM SVANidhi and PMAY** (union of both specs).
**AC-M6.5** Footer offers Hindi (`🔊 Listen in Hindi`), Kannada (`ಕನ್ನಡ`) and Tamil (`தமிழ்`) pills, each opening an inline ~20-second audio explainer via Bhashini/Sarvam/Edge TTS.
**AC-M6.6** `Share Verdict Image` produces a WhatsApp-ready card that hides exact salary and shows only *Cash in Hand*, *Total Interest*, *Safety Rating*.
**AC-M6.7** Playwright evidence at 1440px and 390px after each pass.

### M7 — Deterministic math engine and schemas (product §3/§5)

Scope: pure Python services for net disbursal, IRR/True APR, FOIR, three-state survival, scheme EMI delta; Pydantic request/response schemas with field-level confidence; golden-vector unit tests.
**AC-M7.1** `Net Disbursal = P − (F_proc + GST18% + I_bundled + C_other)`, itemised.
**AC-M7.2** True APR solves `NetDisbursal = Σ EMI/(1+r)^t` for `r`, APR = `r × 12`; solver tested on known vectors and edge cases (zero-fee, fee-heavy, zero interest).
**AC-M7.3** No LLM, prompt or UI code contains arithmetic; all figures come from these services.
**AC-M7.4** Pydantic enforces schema and `high`/`verify` confidence flags on extraction responses.
**AC-M7.5** pytest covers all five formulas plus boundary cases (zero salary, 0%/100% slider extremes, negative surplus, fee > cash).

### M8 — Ingestion, PII and AI guardrails (product §3)

Scope: client regex scrubber; PyMuPDF/pdfplumber Tier 1 with coordinates; Gemini Vision Tier 2 structured outputs; regulatory grounding auditor; merged verified audit JSON.
**AC-M8.1** Name, PAN, Aadhaar, phone and account numbers are removed in-browser before upload; privacy pill reflects actual scrubbing state.
**AC-M8.2** Tier 1 returns coordinate-accurate text/tables for digital KFS; Tier 2 handles scans/screenshots and produces schema-valid JSON.
**AC-M8.3** Auditor returns clause quote + rupee impact + confidence for each flag; hardcoded RBI checks run alongside LLM analysis.
**AC-M8.4** Any `verify` field stays amber and gates math until one-tap confirmation.
**AC-M8.5** Merged audit JSON is the single response consumed by Screens 1 and 2; raw uploads auto-delete.

### M9 — Data, trust, accessibility and final gates (UI §7, premium guide §4–6)

Scope: Supabase schema (anonymized benchmarks, four hardcoded scheme rules, optional session snapshots with raw-upload auto-deletion); jargon tooltips; WCAG AA+ / 48px targets; three-pass audits; Playwright evidence; edge-case stress tests.
**AC-M9.1** Supabase stores only anonymized benchmarks, scheme rules and optional snapshots; no raw KFS retained.
**AC-M9.2** Dotted-underline tooltips for `APR`, `FOIR`, `Cooling-Off Period`, `Foreclosure` use the user's own numbers.
**AC-M9.3** No pre-checked boxes, affiliate links, urgency timers or affirmative eligibility claims anywhere.
**AC-M9.4** Audit log shows three passes per view plus 1440px and 390px screenshots for every view and major state.
**AC-M9.5** Long labels, empty states, error banners and slow loading hold layout structure; no overflow at 390px.
**AC-M9.6** Every AC in this plan is checked off with evidence before release.

---

## 3. Full feature coverage matrix

| Spec source | Feature | Milestone / AC |
| :--- | :--- | :--- |
| Product §1 | Value before friction; no upfront budget form | M2 / AC-M2.1, M2.5 |
| Product §1 | Firewalled AI & math; zero AI arithmetic | M7 / AC-M7.3, M8 |
| Product §1 | Bad-month stress testing vs static surplus | M5 / AC-M5.3 |
| Product §1 / UI §1 | Zero-conflict, no commissions/dark patterns | M9 / AC-M9.3 |
| Product §2.1 | Upload KFS PDF / image entry | M2 / AC-M2.1–2.3 |
| Product §2.1 | Paste agent SMS/WhatsApp pitch entry | M2 / AC-M2.1 |
| Product §2.1 | Manual quick mode (3 inputs) | M2 / AC-M2.1, 2.2 |
| Product §2.1 / UI §3 | Optional KFS Diff Mode (2 offers) | M2 / AC-M2.4 |
| Product §2.1 / UI §3 | Net-disbursal haircut (fees, 18% GST, stamp, insurance) | M3 / AC-M3.1–3.2; M7 / AC-M7.1 |
| Product §2.1 | Total amount repaid | M3 / AC-M3.1 |
| Product §2.1 | True APR vs advertised rate + badge | M3 / AC-M3.3; M7 / AC-M7.2 |
| Product §2.1 | Bundled insurance red flag | M4 / AC-M4.1 |
| Product §2.1 | Penal charge abuse red flag | M4 / AC-M4.1 |
| Product §2.1 | Foreclosure & lock-in red flag | M4 / AC-M4.1 |
| Product §2.1 | Cooling-off escape hatch red flag | M4 / AC-M4.1–4.2 |
| Product §2.1 / UI §3 | Clause-backed "See in PDF" bounding-box citations | M4 / AC-M4.3 |
| UI §3 | Privacy shield pill, segmented hero, dashed dropzone, exact copy | M2 / AC-M2.2 |
| UI §3 | Receipt card collapse, haircut bar, confidence pill | M3 / AC-M3.1–3.5 |
| UI §3 | 2–4 severity-sorted alert cards + sticky CTA | M4 / AC-M4.1, 4.5 |
| Product §2.2 / UI §4 | 3 fields + savings toggle, steppers, Indian formatting | M5 / AC-M5.1 |
| Product §2.2 | FOIR gauge and three colour zones | M5 / AC-M5.2 |
| Product §2.2 / UI §4 | Planned / Real-World (+15%) / Shock cards | M5 / AC-M5.3, 5.6 |
| Product §2.2 / UI §4 | Salary −20%…+20% slider | M5 / AC-M5.4 |
| Product §2.2 / UI §4 | Expense ₹0…+₹15k slider + 3 presets | M5 / AC-M5.4 |
| Product §2.2 | 1-tap WhatsApp negotiation/cancellation script | M6 / AC-M6.1 |
| Product §2.2 | Save-instead counterfactual (< ₹1L) | M6 / AC-M6.2 |
| Product §2.2 / UI §5 | Govt matcher trigger (>15% APR or Amber/Red) | M6 / AC-M6.3 |
| Product §2.2 | Four schemes + 2-question check + EMI savings | M6 / AC-M6.3–6.4 |
| Product §2.2 / UI §5 | Family verdict card + Hindi/Kannada/Tamil audio | M6 / AC-M6.5 |
| Product §2.2 / UI §5 | Privacy-safe share image | M6 / AC-M6.6 |
| Product §3 | Client PII scrubber before network | M8 / AC-M8.1 |
| Product §3 | Strict schema + `high`/`verify` confidence | M7 / AC-M7.4, M8 / AC-M8.4 |
| Product §3 | Rule-backed RBI compliance checks | M4 / AC-M4.2 |
| Product §4 | Next.js, Tailwind, PDF.js, FastAPI, PyMuPDF, Gemini, NumPy/custom IRR, Supabase, TTS | M1 + M7 + M8 + M9 |
| Product §5 | All five formulas | M7 / AC-M7.1–7.2, M5 / AC-M5.3 |
| UI §2 | Exact palette, typography, radii, elevation | M1 / AC-M1.2, M9 / AC-M9.4 |
| UI §6 | Scanning checklist, spring numbers, haptics | M3 / AC-M3.5, M4 / AC-M4.4, M5 / AC-M5.5 |
| UI §7 | Zero dark patterns, jargon tooltips, WCAG AA+, 48px targets | M9 / AC-M9.2–9.3 |
| UI §2 | Optional Obsidian mode | M9 / AC-M9.4 (optional, spec-labelled) |
| Guide §2 | DESIGN.md + AGENTS.md | M0 (complete) |
| Guide §4 | Playwright 1440px/390px visual loop | M1 / AC-M1.5 + every UI milestone |
| Guide §5 | Three focused passes per view | M1 / AC-M1.6 + every UI milestone |
| Guide §6 | Screenshot prompting, messy edge-case tests | M1 / AC-M1.5, M9 / AC-M9.5 |

---

## 4. Reusable code → Next.js + FastAPI mapping

The V1 code is a **reference for patterns and tests, not a drop-in**. Most domain rules change (12% consumer loan math becomes net-disbursal/IRR/FOIR/survival math; 15-scheme catalogue becomes four credit-linked schemes). No V1 file is copied verbatim into the runtime.

| Existing file | New home | Disposition |
| :--- | :--- | :--- |
| `server/src/services/calculations.ts` | `backend/app/services/survival_math.py` | **Pattern reuse only**: pure, integer-rupee, guarded functions + `summarizeBudget` invariant becomes `S_planned`; replace `emiBurden` denominator with net salary and new-EMI inclusion (FOIR). |
| `server/src/services/loanImpact.ts` | `backend/app/services/loan_impact.py` | Reuse the "inputs + formulas + verdict view-model" shape; replace formulas with net disbursal / IRR / FOIR / 3-state. |
| `server/src/services/kfsParser.ts` | `backend/app/services/extraction.py` + Pydantic schema | Reuse field/confidence/provenance concepts and "never derive a missing value"; expand from 8 fields to fees, APR, penal, foreclosure, cooling-off, coordinates. Regex alone is insufficient (hybrid Tier 1/2). |
| `server/src/services/kfsReview.ts` | `backend/app/schemas/extraction.py` + client verify UI | Reuse validation boundaries; convert to Pydantic `high`/`verify` gating. |
| `server/src/services/pdfText.ts` | `backend/app/services/document_ingestion.py` + client PDF.js layer | Replace with PyMuPDF/pdfplumber coordinate extraction; keep "never log document contents". |
| `server/src/services/pdfValidation.ts`, `storage.ts` | `backend/app/services/upload.py` | Reuse signature/MIME/size validation; storage moves to Supabase with auto-delete. |
| `server/src/services/matcher.ts`, `matchView.ts`, `catalogue.ts`, `schemeProfile.ts` | `backend/app/services/scheme_matcher.py` + `data/schemes.json` | Reuse three-valued rule evaluation, reason strings, "official-only checks" and non-decision framing; replace 15 general schemes with 4 credit-linked schemes + EMI-delta calculation. |
| `server/src/services/privacy.ts` | client PII scrubber + `backend/app/services/retention.py` | Reuse deletion-summary idea; add browser-side regex redaction and raw-upload auto-deletion. |
| `server/src/services/validation.ts` | `backend/app/schemas/*.py` | Reuse strict input validation philosophy (non-negative integers, no strings/NaN). |
| `server/src/db/{index,repository}.ts`, `schema.sql`, `seed.ts` | Supabase migrations + `backend/app/db/*` | Replace SQLite with PostgreSQL: anonymized benchmarks, hardcoded scheme rules, optional snapshots; no local single-file DB. |
| `client/src/lib/reviewSafety.ts` | `web/src/lib/verification.ts` | Reuse `verify`/provenance state helpers and confirmed-field key pattern for amber `Tap to verify` gating. |
| `client/src/lib/format.ts`, `flow.ts`, `components/money.tsx` | `web/src/lib/format.ts`, `web/src/components/` | Reuse Indian rupee formatting and tabular-numeral discipline; replace V1 allocation/flow bars with haircut bar, FOIR gauge and survival cards. |
| `client/src/pages/*`, `App.tsx` | `web/src/app/` two routes | Do not port; rebuild per Screen 1/2 contracts. |
| `server/tests/*.test.ts` | `backend/tests/test_*.py` (pytest), `web/e2e/*.spec.ts` (Playwright) | Port golden vectors and workflow coverage; fixtures (`kfsFixtures.ts`, `pdfFixtures.ts`) inform new fictional KFS test data. Vitest suite is not reusable as executable code. |
| `docs/source-log.md`, evaluation docs | keep as historical evidence | Mark superseded where they describe the V1 15-scheme catalogue. |

---

## 5. Definition of done (applies to M2–M6)

1. Three passes completed and logged (structure -> tactile -> subtraction audit).
2. Playwright screenshots at **1440px and 390px** captured, inspected and filed for each pass and each major state.
3. Spec copy exactly matches `docs/UI_UX_SPEC.md`; tokens exactly match `DESIGN.md`.
4. All milestone ACs pass; numbers trace to deterministic services with pytest coverage.
5. No new dark patterns, no AI arithmetic, no PII to external APIs, no unapproved eligibility claims.

---

## 6. Conflicts, ambiguities and missing requirements

| # | Item | Resolution / action needed |
| :-- | :--- | :--- |
| 1 | Premium guide template (dark `#0A0A0B`, Geist, blue accent, 3-column grids, two-scheme example) contradicts UI spec. | **Resolved:** specs override per rule; `DESIGN.md` uses Alabaster Slate, Plus Jakarta Sans/Inter, indigo, no generic grids. |
| 2 | Old `BUILD_PLAN.md` says "Avoid Tailwind/component libraries" and targets Vite/Express/SQLite; old `PRODUCT_DESIGN.md` says system fonts/no dependencies. | **Resolved:** explicitly superseded in `DESIGN.md`/`AGENTS.md`/this plan; update or archive those docs in a later documentation pass (not done here). |
| 3 | UI §5 names PM Mudra / PMEGP only; product §2.2 names four schemes (adds PM SVANidhi, PMAY). | **Resolved by union:** all four compared (AC-M6.4). |
| 4 | Product §5 shock = ₹5,000 emergency **or** 10% pay drop; UI §4 names only ₹5,000. | **Resolved by union:** default ₹5,000 plus a 10%-drop mode (AC-M5.3). |
| 5 | Product §1 labels KFS Diff "optional"; UI §3 exposes the link unconditionally. | **Resolved:** UI surface is mandatory; compare mode implemented (AC-M2.4). |
| 6 | Obsidian mode is "optional per spec". | Included as optional AC-M9.4; cannot be silently dropped if built. |
| 7 | `GST_18%` base in net-disbursal formula is unspecified (processing fee only, or fee + insurance/stamp). | Implement the literal formula from product §5; pin the GST base to the cited KFS clause during M7/M8 and record the decision in the build log. |
| 8 | RBI cooling-off / 3-working-day validity / floating-rate foreclosure wording needs authoritative sourcing before any claim is shown. | Hardcoded checks must cite verified RBI text; no legal claim without evidence (M4/AC-M4.2). |
| 9 | TTS provider is a choice (Bhashini / Sarvam / Edge TTS); Supabase and Gemini keys/env are absent; no `opencode.json` exists for Playwright MCP. | Environment/config task before M1/M6: add credentials, choose provider, add Playwright MCP config. Not created here (no implementation/config changes requested). |
| 10 | No Next.js/FastAPI/Python code or tests exist in the repo; all V1 tests are Vitest/Express. | M1 is greenfield scaffolding; V1 assets are pattern references only (§4). |
| 11 | The three new spec files are currently untracked; nothing in this phase has been committed. | Await user instruction to stage/commit foundation docs. |
| 12 | UI §4/§5 require the verbatim certain CIBIL sentence "One medical bill or repair will bounce your EMI and hurt your CIBIL score."; product §1 / UI §1 require honest, traceable output and forbid simulated findings. | **Resolved in M5:** conditional copy distinguishes a simulated shortfall from an actual missed payment; the danger styling remains only for negative simulated surplus. Recorded in `docs/BUILD_LOG_M5.md`. AC-M5.6 verbatim-string assertion is superseded by the truthfulness guardrail. |
| 13 | Zero take-home income makes FOIR undefined, but the spec gives only percentage-zone copy. | **Resolved in M5:** render `—`, danger status `Danger Zone (income missing — High EMI Bounce Risk)` and an unfilled gauge; never a fabricated percentage. |
| 14 | AC-M6.4 asks for "exact monthly EMI savings" across four government schemes, but no scheme publishes a single borrower EMI or rate (rates are lender-set; benefits are subsidies). | **Resolved in M6 without fabrication:** exact rupee arithmetic at a disclosed common reference rate (this loan's True APR) with official published benefits, a neutral `—` where purpose does not match, and official source links. AC-M6.4 reported PARTIAL in `docs/BUILD_LOG_M6.md` because these are illustrative comparisons, not official quotes. |
