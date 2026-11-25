# UI correction plan — M2/M3 screens

**Date:** 2026-11-24 · **Scope:** UX correction and premium polish on the existing scan tab, rough-numbers tab, receipt/verify flow and KFS Diff compare. No M4–M9 work. No commit.

## Inputs and authority

- The requested `docs/UI_CRITIQUE.md` is **not present** in this checkout (searched the repo; only the skill's own critique reference exists). The task brief is therefore treated as the latest critique. This absence is recorded here and in the final report rather than inventing a critique document.
- The task's palette/logic path placeholders were not filled in. Existing authoritative sources used instead: `DESIGN.md`, `docs/UI_UX_SPEC.md`, `docs/PRODUCT_SPEC.md`, `BUILD_PLAN_V2.md`, and the approved deterministic logic in `web/src/lib/math.ts`, `receipt.ts` and `pii-scrubber.ts`. Their financial/privacy semantics are preserved.

## Conflicts found and resolutions

1. **No `docs/UI_CRITIQUE.md`.** Task brief is the critique. Recorded, not fabricated.
2. **Spec font vs critique.** `DESIGN.md` / UI spec allowed JetBrains Mono for figures. Critique requires Inter with `tabular-nums` + `slashed-zero` and no monospace hero numbers. Critique wins: Inter is used for all figures; JetBrains Mono remains an unused package and is no longer imported.
3. **Spec verification gate vs critique.** M3 gated all receipt math behind `verify` flags. Critique says only `extracted_uncertain` values need confirmation and user-typed values never do; APR is never gated on itemisation. Critique wins: no global gate; a typed value state model is added and only uncertain extracted values can be confirmed. Calculation is blocked only when principal, EMI or tenure is unknown/invalid.
4. **Spec receipt-first flow vs critique live calculation.** M3 hid live calculation behind “See loan truth”. Critique requires immediate calculation from entered totals with optional breakdown. Resolution: live summary always visible in Rough Numbers; full receipt remains one action away.
5. **Spec colour language vs critique.** Existing copy used "emerald" and coloured metric numbers. Critique bans the word, requires neutral metric ink and colour only on status/verdict chips. Colour prose is rewritten and safe/caution/danger text tokens are darkened within the same hue for AA.
6. **`docs/PRODUCT_SPEC.md` still names the base palette.** Base fills remain the specified hex values; new `*-ink` text variants are added solely to meet AA 4.5:1. Documented in `DESIGN.md` and `docs/UI_UX_SPEC.md`.
7. **Motion default conflict.** `AGENTS.md`, `BUILD_PLAN_V2.md` and old build logs specify spring `stiffness: 400, damping: 30`. The latest critique specifies `350ms` `cubic-bezier(.2,.8,.2,1)` with rAF figure tweening. The critique wins for these M2/M3 screens; `DESIGN.md` now records 350ms as the default and keeps spring values as an approved alternative for physical gestures. No M1 spring demo was changed.

## State model

```ts
type ValueState =
  | "entered"             // typed by the user; never needs confirmation
  | "extracted_confident" // extracted with confidence; never needs confirmation
  | "extracted_uncertain" // extracted/flagged; needs one-tap confirmation
  | "unknown";            // no usable value; renders "—" in neutral ink, no bar fill

type FieldValue = { value: number | null; state: ValueState };
```

- `principal`, `emi`, `tenure`: calculation runs only when all three are known, finite, positive and valid. Otherwise metrics render `—` and the bar has no fill.
- `deductions`: optional; blank is `0`. Invalid or `>= principal` shows an inline error. APR returns a typed error; cash/payback facts remain visible.
- `advertisedRate`: optional; quoted-vs-effective gap is shown only when filled.
- Only `extracted_uncertain` itemised fields expose a confirm action. No document extraction is simulated.

## APR contract

- One pure function: `solveTrueApr` in `web/src/lib/math.ts`. No component does financial arithmetic.
- Existing formula and convention kept: solve `NetDisbursal = Σ EMI/(1+r)^t` for monthly `r`; report `APR = r × 12 × 100` (nominal annualisation, not effective annual).
- Returns a typed result: `{ ok: true, apr }` or `{ ok: false, error: { code, message } }`; never `NaN`/`null` for a calculation attempt.
- Error codes cover invalid principal/EMI/tenure/deductions, deductions ≥ principal, EMI × tenure < net cash, and solver non-convergence.
- Regression anchors: 100000/5000/24 → 18.2%; 150000/7500/24 with 5200 deductions → 21.8%; 125000/5800/30 → 27.4%.

## Files to touch

### Libraries
- `web/src/lib/math.ts` — typed APR result, validation, robust deterministic solver, neutral status helper; keep formatting.
- `web/src/lib/math.test.ts` — new anchors and every specified error case.
- `web/src/lib/values.ts` + test — value states, confirmation rule, input parsing errors, calculation gate.
- `web/src/lib/words.ts` + test — Indian amount words.
- `web/src/lib/comparison.ts` + test — APR percentage-point gap, cost per ₹100, winner/comparability rules.
- `web/src/lib/receipt.ts` + test — remove global verify gate, keep GST/itemisation semantics, expose state-aware helpers.
- `web/src/lib/motion.ts` — 350ms cubic-bezier(.2,.8,.2,1) constants and easing.
- `web/src/lib/sample-offer.ts` — labelled sample fixture routed through the same deterministic math.
- `web/src/lib/routes.ts` — explicit absence of a budget route for the “Coming next” row.

### Components
- `web/src/app/globals.css`, `layout.tsx`, new `icon.svg`, `page` shell — Inter, type/radius scale, AA text tokens, focus ring, no body tracking.
- `web/src/components/loan-xray/loan-xray-screen.tsx` — logomark header, display heading tracking, sample signal, three-step How it works.
- `web/src/components/loan-xray/segmented-tabs.tsx` — sliding pill, 350ms easing, focus ring.
- `web/src/components/loan-xray/scan-offer-tab.tsx` — sample entry, copy cleanup, text scale.
- `web/src/components/loan-xray/manual-quick-tab.tsx` — empty/valid/error states, live summary, receipt access, sample, advertised rate, mobile result bar.
- `web/src/components/loan-xray/money-input.tsx`, `tenure-input.tsx` — raw validation, Indian words, months suffix, muted prefix, 12px minimum helper text.
- `web/src/components/loan-xray/spring-figure.tsx` — rAF number tween, no first-paint animation, reduced-motion instant.
- `web/src/components/loan-xray/result-summary.tsx` — live summary + rewritten comparison blocks (no table, neutral totals, badge+text winner).
- `web/src/components/loan-xray/kfs-diff-panel.tsx` — always-visible summary while editing, sample/empty handling, no nested cards.
- `web/src/components/loan-truth/receipt-card.tsx` — immediate math, optional collapsed breakdown, neutral metrics, typed errors, budget next-step row, no banned copy.
- New `web/src/components/loan-xray/logomark.tsx`, `mobile-result-bar.tsx`.

### Evidence/docs
- `web/scripts/capture-ui-pass.mjs` and `web/artifacts/ui-pass/` — 1440×900 and 390×844 evidence for every requested state.
- `DESIGN.md`, `docs/UI_UX_SPEC.md` — update type/radius scales, Inter figures, AA text tokens, APR convention, value states, comparison and motion rules.
- Final report in chat (not committed).

## Execution stages

1. **A — correctness/trust:** typed APR + tests, state model + tests, input errors, immediate calculation, copy cleanup.
2. **B — foundations:** type/radius tokens, AA text tokens, neutral metrics, card/border subtraction, focus ring, grid alignment.
3. **C — UX/comparison:** headline gap + per-₹100 cost, mobile blocks, winner rules, words/suffix/rate field, live calc + receipt, budget next step.
4. **D — craft/motion:** logomark/favicon, sample, How it works, 350ms rAF/scaleX/pill motion, mobile result bar, no fake skeletons.
5. **Verify:** lint/typecheck/tests/build, Playwright both viewports, overflow assertion, keyboard walkthrough, reduced motion, screenshot inspection.

## Verification record

- `npm run lint`, `npm run typecheck`, `npm test` (46 tests) and `npm run build` all pass after the final edits.
- `node scripts/capture-ui-pass.mjs` regenerates evidence in `web/artifacts/ui-pass/` for eight states at `1440×900` and `390×844`, plus a viewport-only mobile result-bar capture. `diagnostics.json` reports no horizontal overflow, no interactive target below `48×48px`, and none of the banned strings in rendered text.
- Observed and fixed during visual QA: a permanent `Sample` badge beside the manual sample button; neutral small `—` placeholders; no autofocus on mobile; conditional bottom padding so empty states have no dead space; receipt scroll now waits for the animated panel and clears the sticky header; softened unknown figures.
- Evidence inspected: `web/artifacts/ui-pass/01-entry-*`, `02-manual-empty-*`, `03-manual-filled-*`, `04-manual-error-*`, `05-receipt-*`, `06-receipt-breakdown-*`, `07-compare-*`, `08-mobile-result-bar-*`.
- Reduced-motion behaviour is implemented in `motion.ts` and `spring-figure.tsx`; the capture script does not emulate reduced motion, so that check is code-level plus the existing unit tests.

## Reference redesign pass (2026-11-25)

**Scope:** rebuilt Screens 1–3 (entry, receipt, KFS Diff) against `docs/references/ArthaCheck redesign.pdf` / `.html`; updated `DESIGN.md`, `docs/UI_UX_SPEC.md`, `tokens/page.tsx` and the capture harness. No M4–M9 work; no commit.

- New visual contract: warm canvas `#F5F4F0`, white cards, near-black truth panel `#0F1411`, mint/amber status, Geist UI, Instrument Serif hero/APR/verdict, Geist Mono supporting figures. The earlier Inter/indigo/"Calm Clarity" sections are superseded.
- Entry: static header, compact inline tabs (`Scan offer` default, `Rough numbers`), exact tab subcopy, labelled sample offer, inline input errors, live dark APR panel with haircut bar labels below the bar.
- Receipt: compact dark hero (mobile `358×292` at `x16/y72`, no metrics/CTA) plus four-row white card (`358×229` at `y376`), breakdown, budget `Coming next`, desktop/mobile `Edit loan`.
- KFS Diff: serif verdict with displayed-APR gap (`3.7 points`), cost-per-₹100 summary, A/B table with `Lower APR` pill, per-offer editors with sample labels, close X.
- Deterministic logic preserved: sample A `23.7%`, sample B `27.4%`, `₹94,800` cash in hand; unknown data stays `—`; no fabricated extraction/RBI audit; budget CTA remains `Coming next`.
- Gates: `typecheck`, `lint`, `test` (47/47) and `build` all pass. `node scripts/capture-ui-pass.mjs --base=http://localhost:3000` reports no overflow, no sub-48px targets, no banned copy, and `hasSampleBadge: true` on all sample states.
- Evidence paths (1440×900 and 390×844, plus viewport-only mobile bar): `web/artifacts/ui-redesign/01-entry-*`, `02-manual-empty-*`, `03-manual-filled-*`, `04-manual-error-*`, `05-receipt-*`, `06-receipt-breakdown-*`, `07-compare-*`, `08-mobile-result-bar-*`, and `diagnostics.json`. Additional inspected screenshots: `entry-scan-1440.png`, `entry-manual-empty-1440.png`, `entry-manual-sample-1440.png`, `receipt-1440.png`, `compare-1440.png`, `entry-scan-390.png`, `entry-manual-sample-390.png`, `receipt-390.png`, `compare-390.png`, `tokens-1440.png`.
- Visual QA fixes: reloaded dev server after stale CSS chunk; compacted tabs; corrected bar order/labels and removed percentage row; compacted mobile receipt dark panel; aligned compare kicker/verdict/table by moving the kicker into the verdict header and absolutely positioning the close X; scroll to top on sample load; fixed sample-badge diagnostic regex.
