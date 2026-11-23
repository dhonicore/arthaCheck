# Targeted M2 corrections — build log

**Date:** 2026-11-23 · **Branch:** `rebuild/arthacheck-v2` · **Scope:** targeted M2 corrections only; no M3 features, no new dependencies.
**Read first:** `AGENTS.md`, `DESIGN.md`, `docs/PRODUCT_SPEC.md`, `docs/UI_UX_SPEC.md`, `docs/PREMIUM_UI_GUIDE.md`.

## Corrections

1. **KFS Diff winner styling** — `web/src/components/loan-xray/result-summary.tsx`: Net Cash and Total Payback are no longer coloured emerald when principal or tenure differ. Both values stay in `--ink`; a neutral `₹… gap · terms differ` note appears only under the larger value, and the card header states the context plus the exact principal/tenure gaps. True APR keeps its deterministic IRR colour/semantics; foreclosure penalty comparison is unchanged.
2. **Privacy truthfulness** — `web/src/components/loan-xray/{scan-offer-tab,privacy-pill,loan-xray-screen}.tsx`: the pill starts idle and only turns active after a local regex check on pasted text. File uploads report only a **filename** check (contents neither scanned nor uploaded). Status copy states that raw text stays on the device, that only sanitized text would be eligible for future extraction, and that a regex check cannot catch every personal detail. No "Ready to extract" claim remains.
3. **Mobile KFS Diff** — `web/src/components/loan-xray/kfs-diff-panel.tsx`: comparison results remain first; Offer A and Offer B are independently expandable disclosures with `aria-expanded`, `aria-controls`, labelled regions, 48px triggers and all five fields retained.
4. **Landing spacing** — no change. Captured layouts already have balanced whitespace at both viewports; added spacing would be filler.

## Privacy verification (code audit)

- No `fetch`, `axios`, `XMLHttpRequest`, `sendBeacon`, WebSocket or absolute URL exists anywhere in `web/src` — M2 makes **zero network requests**.
- Raw pasted text remains in local React state (`pasted`); `scrubPii(pasted).text` is the only sanitized value retained in `scrubbed`, and it is explicitly the only payload eligible for any future network call.
- File uploads keep the `File` object locally; only the filename is regex-checked. No contents are read or transmitted.
- The UI now states these facts rather than claiming full privacy protection from a regex pass.

## Three passes and evidence

| Pass | Focus | Result | Evidence |
| :--- | :--- | :--- | :--- |
| 1 | Structure & hierarchy | Neutral comparison cells, context note, disclosure regions, truthful privacy states. Computed colours verified: with different terms Net Cash / Total Payback = `rgb(15,23,42)` both sides, True APR lower value = `rgb(5,150,105)`. | `web/artifacts/m2-corrections/pass1-*.png`, `pass1-diagnostics.json` |
| 2 | Tactile feel | Shortened neutral notes for mobile, clarified context copy, disclosure chevron with `motion-reduce` guard. Found sticky-header artifact in full-page captures after scrolling → harness now scrolls to top before capture. | `pass2-*.png`, `pass2-diagnostics.json` |
| 3 | Subtraction audit | Removed redundant "Updates instantly." copy. Final 12 screenshots across 6 states × 1440/390: 0 overflow, 0 sub-48px targets, correct region visibility for independent disclosures. | `pass3-*.png`, `pass3-diagnostics.json` |

Final states: `01-scan-default`, `02-scan-paste`, `03-kfs-diff`, `04-kfs-diff-open-a`, `05-kfs-diff-open-b`, `06-kfs-diff-matched-terms` at desktop 1440px and mobile 390px.
In `06-kfs-diff-matched-terms` the terms were equalised in-browser: Total Payback then legitimately shows emerald on the lower value, while Net Cash (equal) remains neutral — confirming the rule is term-based, not a blanket removal.

## Verification

- `cd web && npm test` → 2 files, 13 tests passed
- `cd web && npm run lint` → clean
- `cd web && npm run typecheck` → clean
- `cd web && npm run build` → clean
- `node scripts/capture-m2-corrections.mjs --pass=3` → 12 screenshots, 0 overflow, 0 small targets

## Sticky-header regression verification (M2 close-out)

`web/scripts/verify-kfs-diff-header.mjs` exercised initial load, both tab switches, opening KFS Diff, expanding Offer A, expanding Offer B, and scrolling (300px and page bottom) at 1440px and 390px. Evidence: `web/artifacts/m2-header-check/`.

- DOM geometry at every step: exactly **1** `<header>`, computed `position: sticky`, `top: 0`, and exactly one "ArthaCheck" wordmark at y=12 — including every scrolled state.
- Viewport-accurate screenshots show only one header, pinned at the top. No duplicate header appears in the app.
- The previously observed "second header mid-page" is reproducible only in `pass=09-scrolled-fullpage-artifact-*`, where Playwright captures `fullPage: true` while the page is scrolled. Chromium stitches a full-page screenshot from the current viewport and paints the sticky header at its scroll offset, duplicating it visually. This is a capture artifact, not a UI regression; the capture harnesses already scroll to top before full-page captures.
- The kicker/H1 passing beneath the translucent sticky header while scrolling is expected sticky behaviour (`bg-surface/80` + backdrop blur), not an overlap defect.

**Decision:** no application fix required.

No commit was made.
