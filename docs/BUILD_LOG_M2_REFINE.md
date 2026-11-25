# M2 premium refinement — build log

**Date:** 2026-11-23 · **Branch:** `rebuild/arthacheck-v2` · **Scope:** M2 UI refinement only; no M3 features.
**Precedence:** `docs/PRODUCT_SPEC.md` + `docs/UI_UX_SPEC.md` over `docs/PREMIUM_UI_GUIDE.md` examples.
**Craft references (principles only, no layout/colour copying):** Betterment (editorial display voice vs compact functional UI), Wealthfront (one dominant numeral per band, restrained depth), Public (near-monochrome surface, hairlines, precise tabular alignment). ArthaCheck's specified palette and fonts were left unchanged.

## Three passes and visual evidence

| Pass | Focus | Findings / fixes | Evidence |
| :--- | :--- | :--- | :--- |
| 1 | Structure & hierarchy | Added tracked kicker + larger Loan X-Ray heading and readable subcopy; restructured dropzone into an icon + aligned copy + "Choose file" affordance; turned KFS Diff link into a quiet link; moved comparison results above the two offer editors; True APR became a single dominant figure with supporting metrics below; deduction helper moved to its own line. No overflow or small targets at either viewport. | `web/artifacts/m2-refine/pass1-*.png` (10 screenshots), `pass1-diagnostics.json` |
| 2 | Tactile feel | Replaced off-token `shadow-sm` on active tab with a hairline border; spring transitions for tab panels with `prefers-reduced-motion` guard; `aria-describedby` on the dropzone; stacked legend stacked cleanly on mobile. Found mobile delta text clipped by inherited `white-space: nowrap` → added `whitespace-normal`. Bar ratios verified visually and via `aria-label`: 83/17 default, 80/20 filled. | `pass2-*.png`, `pass2-diagnostics.json` |
| 3 | Subtraction audit | Shortened delta copy to fit mobile ("₹25,000 more", "9.2 pts lower"), removed redundant "Editable" labels, shortened the legend note and "Updates instantly." copy. Final capture: all five states at 1440px and 390px, zero overflow, zero sub-48px targets, correct tabular figures. | `pass3-*.png`, `pass3-diagnostics.json` |

Final screenshots (all affected states):
- `web/artifacts/m2-refine/pass3-01-scan-default-{desktop-1440,mobile-390}.png`
- `web/artifacts/m2-refine/pass3-02-manual-tab-{desktop-1440,mobile-390}.png`
- `web/artifacts/m2-refine/pass3-03-manual-filled-{desktop-1440,mobile-390}.png`
- `web/artifacts/m2-refine/pass3-04-kfs-diff-{desktop-1440,mobile-390}.png`
- `web/artifacts/m2-refine/pass3-05-scan-paste-{desktop-1440,mobile-390}.png`

## Verification

- `cd web && npm test` → 2 files, 13 tests passed (math + PII scrubber unchanged).
- `cd web && npm run lint` → clean.
- `cd web && npm run typecheck` → clean.
- `cd web && npm run build` → clean (static routes `/`, `/tokens`).
- `node scripts/capture-m2-refine.mjs --pass=3` → 10 screenshots, 0 overflow, 0 small targets.

## Scope integrity

No M2 function, field, calculation, ARIA relationship or user flow was removed: three entry paths, KFS Diff, five per-offer fields, local PII scrub, checklist, all result figures and bar semantics remain. No M3 screens or features were added. No new dependencies, gradients, oversized shadows or off-token colours; remaining colour usage is from `DESIGN.md` only.

Nothing was committed.
