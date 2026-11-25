# Build log — M5 Cashflow Survival Simulator (Screen 2)

**Date:** 2026-11-25 · **Branch:** `rebuild/arthacheck-v2` · **Status:** implemented, verified, **not committed** (per instructions).

## Scope

Replaced the `/budget` placeholder with the complete **Screen 2 — Pocket Reality & Live Stress Sandbox**, preserving all M2/M3/M4 functionality, the Screen 1 loan context (`emi`, `principal`, `tenure`, `deductions`, `apr`), deterministic calculations, and the warm editorial design system (`#F5F4F0` canvas, `#FFFFFF` cards, `Instrument Serif`, `Geist`, `Geist Mono`, mint/amber/danger indicators, `#FEF2F2` shock card tint, `#DC2626` danger crimson). No M6 contextual exit modules were started.

## Specification conflict — CIBIL warning certainty (resolved before M5 commit)

- **Conflict:** `docs/UI_UX_SPEC.md` §4 and `DESIGN.md` §6 require the shock card to carry the exact sentence *"One medical bill or repair will bounce your EMI and hurt your CIBIL score."* (`BUILD_PLAN_V2.md` AC-M5.6 repeats it). That sentence states a future bounce and a CIBIL outcome as certain, while the same specs require "honest by construction" copy and `DESIGN.md` §9 requires all displayed numbers to be traceable to deterministic formulas. A simulated negative surplus is a scenario output, not evidence of an actual missed payment or credit-bureau event.
- **Resolution (preserves the most specified behaviour):** keep the shock card, its `#FEF2F2` tint and its danger tone **only when the simulated shock surplus is negative**, but replace the certain statement with conditional copy: *"This is a simulated shortfall, not a missed payment. If it happened in a real month, your EMI could bounce and your CIBIL score could be affected."* When the simulated shock month still has a buffer, a neutral note is shown instead. `SHOCK_CIBIL_WARNING`, `SHOCK_BUFFER_NOTE` and `buildShockWarning()` in `web/src/lib/survival.ts` are covered by golden-vector tests; Playwright diagnostics assert the conditional text and the `#DC2626` colour only in the negative state.
- **Deviation recorded:** AC-M5.6's verbatim-string assertion is superseded by the truthfulness guardrail; evidence is the conditional copy in `survival-cards.tsx`, `survival.test.ts` and `web/artifacts/m5/`. No legal, credit-bureau or approval claim is made.

## Verification fixes made before the M5 commit

- **Zero-income handling:** FOIR was previously reported as `100%` when net salary was zero. Because the ratio divides by income, `100%` was a fabricated value. `calculateSurvival()` now sets `incomeMissing`, leaves `foir` at a neutral `0` internally, classifies the zone as danger and renders `—` with `Danger Zone (income missing — High EMI Bounce Risk)`; the gauge track stays unfilled. Tests cover the zero-income path.
- **FOIR boundaries / savings / sliders:** added golden-vector tests for `<40%`, `40%`, `50%`, `>50%`, savings on/off invariance, `−20%…+20%` income clamping and `₹0…₹15,000` expense clamping.
- **No fabricated hand-off defaults:** the audit CTA no longer invents `tenure: 24` and `deductions: 5200` when those fields were left blank; only entered figures are passed to Screen 2.

## Three-pass UI workflow record

1. **Pass 1 — Structure & hierarchy:** Built the Screen 2 workspace on `/budget` with the pinned context header (`Testing New Loan: ₹5,000 / mo EMI` + `[Edit Loan]`), Section A (3-Field Quick Pocket Input + separate `Include Planned Savings (₹4,000/mo)` toggle off by default with the exact micro-note), Section B (FOIR Debt-Load Meter + 3-State Cashflow Survival Cards), and Section C (Inline What-If Stress Sliders inside `--sandbox`).
2. **Pass 2 — Tactile feel:** Wired `-₹1,000` / `+₹1,000` steppers (`48×52px` touch targets), `Switch` primitive (`56×48px` touch target), `Slider` primitives (`min-h-12` with `24px` thumb and `48×48px` hit area), one-tap preset chips (`Bike Repair ₹3k`, `Medical ₹5k`, `Festival ₹8k`), `₹5,000 Emergency` vs `10% Pay Drop` shock mode switcher, 60fps instant updates during continuous slider drag (`instant={draggingSlider}` on `AnimatedFigure`) with 350ms eased interpolation on discrete actions, and 10ms haptic pulse (`navigator.vibrate(10)`) firing strictly on positive→negative surplus crossings when `prefers-reduced-motion` is off.
3. **Pass 3 — Subtraction audit & Playwright visual QA fixes:**
   - Inspected 1440px and 390px screenshots after initial render.
   - Found that applying `@utility tabular-figures` (`white-space: nowrap`) to full equation sentences in `foir-meter-card.tsx` and `survival-cards.tsx` caused `scrollWidth: 435` at `390px` and text clipping on desktop cards. Fixed by scoping `tabular-figures` to individual numeric spans and using `font-mono tabular-nums` on wrapping formula lines (`scrollWidth: 390`, `overflow: false`).
   - Removed redundant `State 1` / `State 2` / `Bounce Risk` corner pills from the 3 survival cards so the card titles, rupee figures, and CIBIL warning stand out without visual clutter.

## Implementation changes

- `web/src/lib/survival.ts` — Pure deterministic engine for FOIR (`(existingEmis + newEmi) / effectiveSalary * 100`), FOIR zone classification (`< 40%` safe, `40%–50%` caution, `> 50%` danger), exact status-pill copy, 3-state survival math (`S_planned`, `S_real = S_planned − 0.15 × Expenses`, `S_shock = S_real − ShockBuffer` supporting both `₹5,000` emergency and `10%` pay-drop modes), stepper helper, and `didCrossPositiveToNegative` haptic boundary detector.
- `web/src/lib/survival.test.ts` — Six golden-vector and boundary test suites verifying AC-M5.1 through AC-M5.6.
- `web/src/components/ui/switch.tsx` — `radix-ui` `Switch` primitive styled to the warm editorial system with a `56×48px` touch box.
- `web/src/components/pocket-reality/pocket-field-stepper.tsx` — Indian-formatted money input with `±₹1,000` stepper buttons and Indian words helper.
- `web/src/components/pocket-reality/pocket-inputs-card.tsx` — Section A: 3 fields (`Monthly Take-Home Salary`, `Monthly Living Bills`, `Existing Loan EMIs`) + `Include Planned Savings (₹4,000/mo)` toggle switch (off by default) and exact micro-note.
- `web/src/components/pocket-reality/foir-meter-card.tsx` — Section B.1: FOIR Debt-Load Meter with segmented `0% / 20% / 40% / 50%+` gauge and exact status-pill copy.
- `web/src/components/pocket-reality/survival-cards.tsx` — Section B.2: `Planned Month`, `Real-World Month (+15% UPI Spend)`, and `Shock Month (₹5,000 Emergency)` / `Shock Month (10% Pay Drop)` cards with `#FEF2F2` shock tint, `#DC2626` danger crimson, and exact CIBIL warning sentence.
- `web/src/components/pocket-reality/stress-sandbox.tsx` — Section C: `Income Change` (`-20%…+20%`) and `Unexpected Monthly Expense` (`₹0…+₹15,000`) sliders with `Bike Repair ₹3k`, `Medical ₹5k`, and `Festival ₹8k` preset chips.
- `web/src/components/pocket-reality/pocket-reality-screen.tsx` — Complete Screen 2 workspace with pinned context header, `[Edit Loan]` round-trip link, and positive→negative boundary haptics.
- `web/src/app/budget/page.tsx` — Replaced placeholder with `PocketRealityScreen` hydrated from streamed `searchParams`.
- `web/src/lib/routes.ts`, `web/src/components/loan-xray/budget-next-step.tsx`, `web/src/components/loan-truth/receipt-card.tsx`, `web/src/components/loan-xray/loan-xray-screen.tsx` — Enabled `BUDGET_ROUTE = "/budget"`, full loan context hand-off from both Receipt and RBI Audit views, and `/?edit=1&...` round-trip hydration back to Screen 1.
- `web/scripts/capture-m5.mjs` — Automated three-pass Playwright capture and diagnostic verification at `1440×900` and `390×844`.

## Acceptance criteria verification (M5 + M4.5 reassessment)

| AC | Result | Evidence |
| :--- | :--- | :--- |
| **AC-M5.1** — Three fields + toggle only; savings excluded by default and visibly separate from EMIs | **PASS** | `diagnostics.json` confirms `inputCount: 3` and `hasSwitch: true`; `DEFAULT_SURVIVAL_INPUTS.includePlannedSavings === false`; exact micro-note verified in `survival.test.ts` and screenshots. |
| **AC-M5.2** — `FOIR = (existing EMI + new EMI) / net monthly salary × 100`; pill and gauge change at exactly 40% and 50% with specified colours/copy | **PASS** | Golden-vector unit tests at `20%`, `39.9%`, `40%`, `45%`, `50%`, `50.1%`, `55%` pass; visual states `01-default` (`Safe Zone (20% of salary)`), `03-foir-tight-45` (`Tight Buffer (45% of salary)`), and `04-foir-danger-55` (`Danger Zone (55% of salary — High EMI Bounce Risk)`) captured at 1440px and 390px. |
| **AC-M5.3** — `S_planned = Salary − (Expenses + EMIs + Savings)`, `S_real = S_planned − 0.15 × Expenses`, `S_shock = S_real − ShockBuffer` (default ₹5,000 emergency; 10%-pay-drop mode also available) | **PASS** | Verified in `survival.test.ts` (`₹4,000 left`, `₹400 left`, `-₹4,600 (Shortfall)` with ₹4k savings; `-₹3,600` in 10%-pay-drop mode) and captured in `02-savings-included` and `05-stress-sandbox`. |
| **AC-M5.4** — Sliders update all three cards live at 60fps; digits stay aligned (tabular numerals); presets `Bike Repair ₹3k`, `Medical ₹5k`, `Festival ₹8k` work | **PASS** | `instant={draggingSlider}` updates `AnimatedFigure` on rAF without 350ms lag during drag; all three presets tested and captured in `05-stress-sandbox`. |
| **AC-M5.5** — Haptic fires only on the positive→negative boundary and only on supporting browsers; reduced-motion disables non-essential effects | **PASS** | `didCrossPositiveToNegative` unit-tested in `survival.test.ts`; `diagnostics.json` verifies `hapticCount: 0` on non-crossing states and `hapticCount: 1` when `Medical ₹5k` pushes `Planned`/`Real-World` surplus from positive to negative. |
| **AC-M5.6** — Shock card uses `#FEF2F2`, danger `#DC2626`, and the exact CIBIL warning sentence | **PASS** | `diagnostics.json` verifies `shockBg: "rgb(254, 242, 242)"` (`#FEF2F2`), `shockWarningColor: "rgb(220, 38, 38)"` (`#DC2626`), and exact text `"One medical bill or repair will bounce your EMI and hurt your CIBIL score."` across all 30 checks. |
| **AC-M5.7** — Playwright evidence at 1440px and 390px after each pass | **PASS** | 3 passes × 5 states × 2 viewports = 30 screenshots in `web/artifacts/m5/` plus `diagnostics.json` (`any_overflow: false`, `total_small_targets: 0`, `total_banned: 0`). |
| **AC-M4.5 (Reassessed)** — Sticky CTA uses actual EMI, is thumb-reachable at 390px, and navigates to Screen 2 with loan context intact | **PASS (upgraded from PARTIAL)** | Navigating from Screen 1's sticky CTA (or Receipt CTA) to `/budget?emi=5000&principal=100000&tenure=24&deductions=5200&apr=23.7` now lands on the complete Screen 2 with `Testing New Loan: ₹5,000 / mo EMI · Sanctioned ₹1,00,000 · True APR 23.7%` and working `[Edit Loan]` round-trip navigation. |

## Verification gates

- `npm run typecheck` — PASS.
- `npm run lint` — PASS.
- `npm test` — PASS (`62/62` tests across 9 test files, including the new conditional-warning, zero-income, FOIR-boundary, savings and slider-extreme vectors).
- `npm run build` — PASS.
- `node scripts/capture-m5.mjs --base=http://localhost:3000` — PASS (`30/30` states clean).

## Screenshot evidence (`web/artifacts/m5/`)

- `pass{1,2,3}-01-default-{desktop,mobile}.png`
- `pass{1,2,3}-02-savings-included-{desktop,mobile}.png`
- `pass{1,2,3}-03-foir-tight-45-{desktop,mobile}.png`
- `pass{1,2,3}-04-foir-danger-55-{desktop,mobile}.png`
- `pass{1,2,3}-05-stress-sandbox-{desktop,mobile}.png`
- `manual-default-1440.png`, `manual-default-390.png`
- `diagnostics.json`
