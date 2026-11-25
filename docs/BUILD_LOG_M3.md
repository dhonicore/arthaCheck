# M3 — Loan Truth Receipt build log

**Date:** 2026-11-23 · **Branch:** `rebuild/arthacheck-v2` · **Scope:** M3 only (`BUILD_PLAN_V2.md:52-60`). M4–M9 untouched. No commit.
**Read first:** `AGENTS.md`, `DESIGN.md`, `docs/PRODUCT_SPEC.md`, `docs/UI_UX_SPEC.md`, `docs/PREMIUM_UI_GUIDE.md`, M3 acceptance criteria.

## Acceptance criteria

| AC | Status | Evidence |
| :-- | :--- | :--- |
| M3.1 Receipt shows Sanctioned Amount, Actual Cash Credited, Total Amount Repaid with haircut bar to scale | PASS | `pass3-02-receipt-*`: Sanctioned ₹1,00,000, cash ₹94,800, payback ₹1,20,000; bar aria-label `Cash credited 95% versus upfront deductions 5%`; measured segments 589/31px desktop, 268/14px mobile. |
| M3.2 Expanding deductions itemises processing fee, 18% GST, insurance, stamp duty and other; sum equals haircut | PASS | `pass3-03-itemised-*`; `receipt.test.ts` proves rows sum exactly to ₹5,200 and that unknown remainder is labelled, never guessed. GST derived at 18% of processing fee. |
| M3.3 True APR via deterministic IRR solver; badge only when significantly above an advertised rate | PASS | `calculateReceipt` delegates to shared `math.ts`; fee-heavy APR > no-fee APR test; `shouldShowAprBadge` tests null/undefined/equal/boundary. No advertised rate exists in M2, so none is invented; the receipt says so. |
| M3.4 Low-confidence fields show amber outline + `Tap to verify`; math blocked until confirmed | PASS | `pass3-04-verify-blocked-*`: four amber fields, four `Tap to verify` controls, figures `—`; `pass3-05-verified-*` restores figures after confirmation; `allVerified` unit test. No extraction/AI result is fabricated. |
| M3.5 Entry zone collapses smoothly; figures spring-interpolate; reduced motion respected | PASS | `AnimatePresence` spring (400/30) entry→compact bar→receipt; `SpringFigure` uses `useReducedMotion` jump; `pass3-01-entry-*`, `pass3-02-receipt-*`, `pass3-07-edit-return-*`. |
| M3.6 Playwright evidence at 1440px and 390px after each pass | PASS | `web/artifacts/m3/pass{1,2,3}-*.png` (7 states × 2 viewports × 3 passes) + diagnostics JSON. |

## Changes

- New `web/src/lib/receipt.ts` — deduction/GST helpers, haircut ratios, badge rule, verification gate; delegates arithmetic to `web/src/lib/math.ts`.
- New `web/src/lib/receipt.test.ts` — 10 numerical/edge-case tests (23 total with M2 tests).
- New `web/src/components/loan-truth/receipt-card.tsx` — receipt, proportional haircut bar, expandable itemisation, confidence gating, compact entry bar.
- `web/src/components/loan-xray/manual-quick-tab.tsx` — entry→receipt transition and Edit loan return; M2 fields and flows preserved.
- `web/src/components/loan-xray/money-input.tsx` — additive `inputClassName` passthrough for amber verify state.
- New `web/scripts/capture-m3.mjs`, `web/artifacts/m3/`, `docs/M3_ASSUMPTIONS.md`, this log.

## Three passes

1. **Structure/hierarchy:** receipt, haircut segments, itemisation disclosure, totals, verification banner. No overflow or small targets.
2. **Tactile:** spring entry→receipt transition, reduced-motion guard, realistic ₹5,200 haircut in captures; measured 95/5 ratio and clamped 0/100 edge case.
3. **Subtraction:** removed redundant card chrome from the entry bar and the "fully itemised" filler line. Final 14 screenshots: 0 overflow, 0 sub-48px targets.

## Verification

- `npm test` → 3 files, **23 passed** · `npm run lint` → clean · `npm run typecheck` → clean · `npm run build` → clean.

## Assumptions and observations

- Assumptions are explicit in `docs/M3_ASSUMPTIONS.md`; the main ones: GST on processing fee only, M2 total is authoritative, no ingestion in M3, no advertised rate invented.
- Observation (M2 untouched): the inherited `getAprSemanticColor` uses danger red above 22%. M3 now uses its own `getReceiptAprColor` (safe <14%, ink 14–22%, caution >22%) so the receipt reserves red for real cashflow danger.

## M3 polish pass (same milestone, no new features)

- Reduced nested card borders: receipt is now a borderless surface inside the existing panel; the entry bar is a hairline row, not a second card.
- High borrowing cost (23.7%) now renders in amber via `getReceiptAprColor`; no danger red in the receipt. Added unit test.
- Unknown fee amounts are labelled `Unclassified (no fee name supplied)` with explicit "no name was guessed" copy, while `Other charges` remains a distinct user field.
- Mobile loan summary is a single compact line with a 48px Edit control.
- Cash Credited hierarchy strengthened: tracked kicker, 40/48px figure, caption, with the deduction figure visually subordinate.
- Three passes with screenshots at 1440px/390px: `web/artifacts/m3/passpolish{1,2,3}-*.png` + diagnostics. Pass 2 aligned the deduction block right on desktop; pass 3 removed a redundant header phrase.
- Final gates: 24 tests passed (11 M3), lint/typecheck/build clean; 0 overflow and 0 sub-48px targets across 14 final screenshots.
