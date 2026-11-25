# Build log — M6 Contextual Exit & Action Modules (Screen 2)

**Date:** 2026-11-25 · **Branch:** `rebuild/arthacheck-v2` · **Status:** implemented, verified and **committed** (see git log). M7 not started.

## Scope

Added the four contextual modules at the bottom of Screen 2, driven by the loan figures from Screen 1, the deterministic audit findings carried through the URL, and the live cashflow simulation:

1. WhatsApp negotiation/cancellation card (fees, bundled insurance, cooling-off).
2. Save-instead counterfactual (`< ₹1,00,000`).
3. Government credit escape hatch (`> 15%` True APR or amber/red FOIR) with purpose pills, two screening toggles and all four schemes.
4. Family verdict card with Hindi/Kannada/Tamil inline audio and a privacy-safe PNG share image.

M2–M5 functionality and the warm editorial redesign (canvas `#F5F4F0`, white hairline cards, Instrument Serif headings/figures, Geist UI, Geist Mono tabular numerals, mint/amber/danger status only) are unchanged.

## Three-pass UI workflow

| Pass | What was done | Findings → fixes |
| :--- | :--- | :--- |
| **1 — Structure & hierarchy** | Real loan context from Screen 1 (`₹1,00,000`, `₹5,000/mo`, `₹5,200` deductions, `₹1,800` insurance, `23.7%` APR, `bundled_insurance` + confirmed `cooling_off` findings), zero animation, all four modules in the intended order. Captured 1440px/390px. | Save-instead was correctly hidden at exactly ₹1,00,000 (spec is `< ₹1,00,000`) but the capture harness lacked a sub-₹1L state → added state `07-save-instead` (₹80,000). The diagnostics regex matched the words "No salary figure is ever shown" → tightened it to numeric salary values only. Scheme cards were too dense on mobile → moved official facts behind an accessible `<details>` "Official facts" disclosure. |
| **2 — Tactile feel** | Keyboard-operable purpose pills, Yes/No toggles and `<details>`; 48px touch targets; localised audio player with transcript; clipboard fallback; canvas share image with Web Share → PNG download fallback. Captured 1440px/390px. | Interactive Playwright check showed `Copy Message` stayed in its initial state when the Clipboard API was blocked → added `document.execCommand("copy")` fallback and re-verified the label changes to `Copied` and the clipboard contains the exact rupee message. Share "Safety Rating" said "Safe zone · shock shortfall", which could imply overall safety → changed to "Safe FOIR zone · shock shortfall". |
| **3 — Subtraction audit** | Removed redundant per-card borders/verbosity, kept one primary action per module, verified long labels and empty states. Captured 1440px/390px. | `diagnostics-pass3.json`: 14/14 checks with `overflow: false`, `smallTargets: []`, `bannedFound: []`, `salaryLeaks: 0`. No further changes needed. |

## Sources used (verified 2026-11-25, no invented scheme terms)

| Scheme | Official source | Published facts used in the UI |
| :--- | :--- | :--- |
| PM Mudra (PMMY) | `https://www.mudra.org.in/offerings` | MUDRA refinances banks/NBFCs/MFIs and does not lend directly; loans up to ₹10 lakh (₹20 lakh Tarun Plus after a successful Tarun loan) for non-corporate, non-farm micro enterprises; **no scheme-wide rate published** → ₹0 verified benefit from official terms, never an invented rate. |
| PMEGP | `https://www.kviconline.gov.in/pmegpeportal/jsp/SchemeFaqApplicant.html` and KVIC eligibility page | General-category margin-money subsidy **15% urban / 25% rural** of project cost; max project cost ₹25 lakh manufacturing / ₹10 lakh service; **new units only**. The comparison uses the conservative published 15% urban figure. |
| PM SVANidhi | `https://pmsvanidhi.mohua.gov.in/` (MoHUA portal) | Collateral-free working-capital tranches **₹15,000 / ₹25,000 / ₹50,000**; official lender product sheets state **7% p.a. interest subsidy on timely repayment**; notified State/UT and vendor certificate/LoR required. Comparison is capped at the ₹15,000 first tranche. |
| PMAY-U 2.0 (ISS) | `https://pmay-urban.gov.in/uploads/guidelines/Operational-Guidelines-of-PMAY-U-2.pdf` | **4% p.a. interest subsidy** on housing loans up to ₹25 lakh, household income up to ₹9 lakh, house value up to ₹35 lakh, max benefit ₹1.80 lakh release / ₹1.50 lakh NPV; for acquisition/construction/enhancement, not routine repair. |

Every scheme card renders the source label, the checked date and a live official link. The comparison footnote states that the reference rate is this loan's True APR, not a scheme quote, and that no eligibility, approval or advice is claimed.

## Implementation changes

- `web/src/lib/schemes.ts` — sourced scheme facts, `emiForRate()`, purpose/status screening, deterministic rupee comparison with a disclosed common reference rate, `shouldShowGovtMatcher()`.
- `web/src/lib/negotiation.ts` — trigger detection from real findings/figures, exact-rupee message builder, `wa.me` deep link.
- `web/src/lib/actions.ts` — save-instead months, share data with salary structurally excluded, share plain text.
- `web/src/lib/vernacular.ts` — 3 language options, ~20-second honest scripts, optional `NEXT_PUBLIC_TTS_ENDPOINT` adapter.
- `web/src/lib/schemes.test.ts`, `negotiation.test.ts`, `actions.test.ts` — 14 new tests (golden vectors, triggers, purpose routing, privacy).
- `web/src/components/pocket-reality/negotiation-card.tsx`, `save-instead-card.tsx`, `government-credit-card.tsx`, `family-verdict-card.tsx`, `contextual-actions.tsx` — the four modules and orchestrator.
- `web/src/components/pocket-reality/pocket-reality-screen.tsx` — mounts `ContextualActions` with loan context + live survival result.
- `web/src/app/budget/page.tsx`, `web/src/lib/routes.ts`, `web/src/components/loan-xray/loan-xray-screen.tsx` — carry real audit findings (`family:status`), insurance premium and entered tenure/deductions from Screen 1; no fabricated defaults.
- `web/scripts/capture-m6.mjs` — three-pass 1440px/390px capture and diagnostics.

## Acceptance criteria

| AC | Result | Evidence / qualification |
| :--- | :--- | :--- |
| **AC-M6.1** Negotiation card only with negotiable fees, bundled insurance or cooling-off; exact rupees; copy + WhatsApp work | **PASS** | Hidden in state `06-no-trigger`; shown with `₹5,200` fees, `₹1,800` insurance and confirmed cooling-off in states `01`–`05`. Interactive Playwright check: `Copy Message` → `Copied`, clipboard starts `Hello, I am reviewing the loan offer of ₹1,00,000…`; `Open in WhatsApp` link decodes to the full message with both figures. |
| **AC-M6.2** Save-instead for loans `< ₹1,00,000` with months of saving | **PASS** | Hidden at exactly ₹1,00,000; state `07-save-instead` (₹80,000, ₹5,000/mo) shows `16 months … buys this ₹80,000 purchase outright`. Unit tests cover the strict boundary. |
| **AC-M6.3** Matcher only when True APR `> 15%` or FOIR amber/red; one question + four pills; Personal hides card | **PASS** | `shouldShowGovtMatcher()` tests (15% false, 15.1% true, safe/null false, caution/danger true); state `06` (10% + safe) has no matcher; Personal collapses the card to a reversible one-line state in `03`. |
| **AC-M6.4** Two Yes/No toggles + side-by-side exact EMI savings for PM Mudra, PMEGP, PM SVANidhi, PMAY | **PARTIAL** | All four schemes, both toggles and the side-by-side comparison are present and tested (states `02`, `04`; golden vectors ₹0 / ₹791 / ₹52 / ₹197). **Qualification:** no scheme publishes a single borrower EMI/rate, so savings are exact arithmetic at a *disclosed* common reference rate (this loan's True APR) with official benefits applied — not official quotes. Schemes whose published purpose does not match show `—` with a reason instead of a fabricated number. This preserves the no-fabrication guardrail at the cost of the spec's literal "exact … for [all four]" reading. |
| **AC-M6.5** Hindi/Kannada/Tamil pills opening inline ~20-second audio via Bhashini/Sarvam/Edge TTS | **PARTIAL** | All three exact pills (`🔊 Listen in Hindi`, `ಕನ್ನಡ`, `தமிழ்`) open an inline player, progress bar and transcript; scripts contain only share-safe figures and no approval claims (state `05`). An optional `NEXT_PUBLIC_TTS_ENDPOINT` adapter is implemented for a hosted provider, but **no provider credentials/backend exist in this milestone**, so headless verification uses the honest device-voice fallback / "No voice is available … read the transcript" message. No provider is claimed when none was used. |
| **AC-M6.6** Share image hides exact salary and shows only Cash in Hand, Total Interest, Safety Rating | **PASS** | `buildShareData()` has no salary input; tests assert neither JSON nor WhatsApp text contains salary; canvas renderer draws exactly the three rows plus a simulation disclaimer. Interactive check: status `Verdict image saved. Salary is not shown.`; diagnostics `salaryLeaks: 0` across all 14 pass-3 states. |
| **AC-M6.7** Playwright evidence at 1440px and 390px after each pass | **PASS** | Pass 1: 6 states × 2 viewports = 12 screenshots; passes 2 and 3: 7 states × 2 viewports = 14 each; **40 screenshots total** in `web/artifacts/m6/` plus `diagnostics-pass{1,2,3}.json` (the sub-₹1L state was added after pass 1's review). Pass 3 summary: 14/14 checks, zero overflow, zero sub-48px targets, zero banned strings, zero salary leaks. |

## Limitations, resolution requirements and remaining dependencies

### AC-M6.4 — scheme savings estimates (PARTIAL)
- **Limitation:** no scheme publishes a single borrower EMI or lender rate. PM Mudra and PMEGP rates are lender-set; PM SVANidhi and PMAY-U publish *subsidies*, not quotes. Therefore "exact monthly EMI savings" cannot come from official published terms alone.
- **Resolution implemented:** every rupee figure is deterministic arithmetic in `web/src/lib/schemes.ts`, using the loan's own True APR as a **disclosed common reference rate** and only benefits quoted from official sources. Mismatched purposes render `—` with a reason. The footnote states "Illustrative only", "not a scheme quote", "not an offer", "not an eligibility decision", "not an approval", "not financial advice", and links the checked official source.
- **Verification:** `web/scripts/verify-m6-privacy.mjs` asserts all seven disclosure phrases are present and no guarantee wording ("guaranteed", "you will save", "assured benefit", "you qualify", "eligible for") appears in the matcher text. PASS.
- **Remaining dependency to make AC-M6.4 literally PASS:** an official lender-quote API or user-entered scheme offer with a documented rate, so savings can be computed against an actual quoted EMI instead of a reference rate. No such provider/credential is specified in the current specs; M7 keeps the disclosed reference-rate model.

### AC-M6.5 — vernacular audio (PARTIAL)
- **Limitation:** Bhashini / Sarvam / Edge TTS require provider credentials and a backend/proxy route that do not exist in M6. The spec names the providers but supplies no keys or endpoint.
- **Resolution implemented:** all three language pills, an inline ~20-second player with progress bar and transcript, and an optional `NEXT_PUBLIC_TTS_ENDPOINT` adapter (POST `{language, text}` → `{audioUrl}`). With no endpoint, the honest device-voice fallback is used; when no device voice exists the UI says so and shows the transcript. No provider is named in the UI unless its endpoint is actually configured.
- **Remaining dependency:** configure a hosted TTS endpoint (and credentials) in the environment, then re-verify the three spoken clips. This is an environment task, not a code blocker.

### Share-image privacy verification (AC-M6.6)
- `web/scripts/verify-m6-privacy.mjs` intercepted every `CanvasRenderingContext2D.fillText` call during share-image generation and inspected the downloaded 107,509-byte PNG. Drawn strings were exactly the verdict heading, the three allowed row labels/values and two disclaimers. No salary figures (`₹40,000`, `₹24,000`, `₹3,000`, …), no "Monthly Take-Home Salary"/"Existing Loan EMIs"/"Monthly Living Bills" field names, and no PNG `tEXt`/`iTXt`/`zTXt` metadata were present. PASS.

## Verification gates

- `npm run typecheck` — PASS.
- `npm run lint` — PASS.
- `npm test` — PASS (76/76 tests across 12 files, including 14 new M6 tests).
- `npm run build` — PASS (`/budget` remains Partial Prerender).
- `node scripts/capture-m6.mjs --pass=pass{1,2,3}` — all passes complete; final pass 3 clean (see above).
- `node scripts/verify-m6-privacy.mjs` — PASS (scheme disclosure + share-image/metadata privacy).
- Interactive Playwright checks — `Copy Message` clipboard, WhatsApp deep link, share-image status and audio transcript fallback verified.

## Screenshot evidence (`web/artifacts/m6/`)

- `pass{1,2,3}-01-contextual-actions-{desktop,mobile}.png`
- `pass{1,2,3}-02-business-comparison-{desktop,mobile}.png`
- `pass{1,2,3}-03-personal-collapsed-{desktop,mobile}.png`
- `pass{1,2,3}-04-home-comparison-{desktop,mobile}.png`
- `pass{1,2,3}-05-audio-and-share-{desktop,mobile}.png`
- `pass{1,2,3}-06-no-trigger-{desktop,mobile}.png`
- `pass{1,2,3}-07-save-instead-{desktop,mobile}.png`
- `diagnostics-pass1.json`, `diagnostics-pass2.json`, `diagnostics-pass3.json`

## Blockers and conflicts

1. **No official scheme-wide EMI/rate** (AC-M6.4): resolved with a disclosed reference-rate comparison and neutral dashes where a scheme does not apply. To make this AC literally PASS, a provider/official quote API would be needed; none is specified or available.
2. **TTS credentials/provider absent** (AC-M6.5): `NEXT_PUBLIC_TTS_ENDPOINT` is optional; without it the device voice is used and labelled honestly. Bhashini/Sarvam/Edge TTS wiring remains an environment task recorded in `BUILD_PLAN_V2.md` §6 item 9.
3. **Verification limitation:** the PNG was produced and its status verified in headless Chromium; device-native `navigator.share` sheet cannot be exercised in this environment (download fallback verified instead).
4. M6 was committed only after the pre-M7 verification above; M7 has not been started.
