# Build log — M4 RBI Red-Flag Audit

**Date:** 2026-11-25 · **Branch:** `rebuild/arthacheck-v2` · **Status:** implemented, verified, committed prior to M5.

## Scope

Added Screen 1's RBI red-flag audit after the M3/redesign commit `e4d9826`. Deterministic loan math, receipt, KFS Diff, privacy scrubbing and the warm editorial design were preserved.

## Sources used & official citation verification (no invented rules or citations)

All quoted RBI text was verified verbatim against official `rbi.org.in` circulars and Master Directions:

| Rule | Official RBI Source & URL | Verbatim Quoted Provision | Deterministic Scope & Applicability Guardrails |
| :--- | :--- | :--- | :--- |
| 3-working-day quote validity | **Key Facts Statement (KFS) for Loans & Advances** (`RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25`, April 15, 2024), Paragraph 5 · `https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663` | *"the KFS shall be provided with a unique proposal number and shall have a validity period of at least three working days for loans having tenor of seven days or more, and a validity period of one working day for loans having tenor of less than seven days."* | Applies to retail and MSME term loans sanctioned on or after October 1, 2024 (credit card receivables exempt). Deterministic check flags explicit `< 3 working days` as a **Confirmed mismatch** for tenors ≥ 7 days; missing text is marked **Verify**. |
| No unstated charges | **Key Facts Statement (KFS) for Loans & Advances** (`RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25`, April 15, 2024), Paragraph 8 · `https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663` | *"Any fees, charges, etc. which are not mentioned in the KFS, cannot be charged by the REs to the borrower at any stage during the term of the loan, without explicit consent of the borrower."* | Deterministic check flags clauses allowing discretionary or undeclared fees outside the KFS as a **Confirmed mismatch** against the KFS boundary rule, without adjudicating whether separate borrower consent exists. |
| Insurance charges | **Key Facts Statement (KFS) for Loans & Advances** (`RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25`, April 15, 2024), Paragraph 7 · `https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663` | *"Charges recovered from the borrowers by the REs on behalf of third-party service providers on actual basis, such as insurance charges, legal charges etc., shall also form part of the APR and shall be disclosed separately."* | Deterministic check always classifies bundled insurance as **`potential` (`Potential — verify`)**, never as a confirmed violation, because third-party insurance is lawful when voluntarily consented to, included in APR, and disclosed separately with receipts. |
| Cooling-off exit | **Reserve Bank of India (Digital Lending) Directions, 2025** (`RBI/2025-26/36 DOR.STR.REC.19/21.07.001/2025-26`, May 8, 2025), Paragraph 10(i) · `https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12848` | *"The borrower shall be given an explicit option to exit a digital loan by paying the principal and the proportionate APR without any penalty during an initial cooling-off period. The cooling off period shall be determined by the Board of the RE as laid down in their loan policy, subject to the period so determined not being less than one day."* | Applies to digital lending activities (note: under Paragraph 10(ii), an RE may retain a reasonable one-time processing fee if disclosed upfront in the KFS). Explicit non-cancellable wording is flagged as a **Confirmed mismatch** with the cited provision; missing text is marked **Verify**. |
| Penal charges | **Fair Lending Practice - Penal Charges in Loan Accounts** (`RBI/2023-24/53 DoR.MCS.REC.28/01.01.001/2023-24`, August 18, 2023), Paragraph 3(i) · `https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12527` | *"Penalty, if charged, for non-compliance of material terms and conditions of loan contract by the borrower shall be treated as penal charges and shall not be levied in the form of penal interest that is added to the rate of interest charged on the advances. There shall be no capitalisation of penal charges i.e., no further interest computed on such charges."* | Effective January 1, 2024 (credit cards, ECBs, trade credits and structured obligations exempt). Explicit `penal interest` / `penal rate` wording is flagged as a **Confirmed mismatch** with Paragraph 3(i). |
| Pre-payment / foreclosure | **Reserve Bank of India (Pre-payment Charges on Loans) Directions, 2025** (`RBI/2025-26/64 DoR.MCS.REC.38/01.01.001/2025-26`, July 2, 2025), Paragraphs 5(i) and 5(iii) · `https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878` | *"For all loans granted for purposes other than business to individuals, with or without co-obligant(s), an RE shall not levy pre-payment charges. The Directions at paragraphs 5(i) and 5(ii) above shall be applicable irrespective of the source of funds used for pre-payment of loans, either in part or in full, and without any minimum lock-in period."* | Applicable to loans sanctioned or renewed on or after January 1, 2026 (with MSE business-purpose thresholds in Paragraph 5(ii) by RE tier/sanctioned limit). When both `floating` rate and foreclosure/lock-in charges appear in the text, the card flags a **Confirmed mismatch** and explicitly prompts the user to verify individual non-business purpose and RE category. Fixed/unspecified rate loans are marked **`potential` (`Potential — verify`)**. |

### Non-adjudication & legal-claim guardrails
- **No false claims of legal violation:** The UI never uses the words "illegal", "unlawful", or "regulatory violation". Findings are strictly separated into **`Potential — verify`** (requires checking KFS disclosures, consent or rate type) and **`Confirmed mismatch`** (an explicit text contradiction between the cited clause and the quoted RBI circular).
- The audit header explicitly states: *"Potential flags are prompts to verify against the document, not legal findings. Confirmed mismatches are deterministic text comparisons against the cited RBI circular — verify loan purpose, borrower type, lender layer and contract context before treating any flag as a regulatory non-compliance."*

## Implementation changes

- `web/src/lib/rbi-audit.ts` — deterministic clause matcher, four severity-sorted flags, three hardcoded checks, explicit `potential` vs `confirmed` status, rupee impacts computed from stored inputs.
- `web/src/lib/rbi-audit.test.ts` — six golden-vector tests for families, status distinction, quotes, impacts, citations and clean-text behaviour.
- `web/src/lib/sample-kfs.ts` + `web/public/sample-kfs.pdf` — fictional sample KFS fixture with selectable text for citation rendering.
- `web/src/lib/pdf-text.ts` — local-only digital PDF text extraction for uploaded KFS files.
- `web/src/lib/rbi-citations.ts` — verified RBI citations with exact quotes and official URLs.
- `web/src/components/loan-xray/rbi-flag-card.tsx` — left severity accent, plain-English explanation, rupee impact, clause quote, citation, `See in PDF`.
- `web/src/components/loan-xray/rbi-audit-panel.tsx` — completed scan checklist, rule checks, flags, sticky CTA.
- `web/src/components/loan-xray/clause-viewer.tsx` — PDF.js renderer with bounding-box highlight; desktop split drawer / mobile bottom sheet; Escape-to-close; reduced motion.
- `web/src/components/loan-xray/scan-offer-tab.tsx` — three-step choreography at 400ms intervals, exact strings, sample-KFS audit action, honest filename-only status for image uploads.
- `web/src/components/loan-xray/loan-xray-screen.tsx` — `audit` view wiring, context-derived EMI/principal, citation state, budget navigation.
- `web/src/lib/routes.ts` — `auditBudgetHref` preserving `emi`, `principal` and `apr`; existing M3 `BUDGET_ROUTE` remains `null` at M4 commit time.
- `web/src/app/budget/page.tsx` — minimal context-only stub at M4 commit time, explicitly labelled `Screen 2 arrives in M5`; replaced in M5 by the full Screen 2 simulator.
- `web/scripts/capture-m4.mjs` — three-pass 1440px/390px evidence capture.

## Acceptance criteria & explicit M5 / M8 dependencies

| AC | Result at M4 commit | Outstanding dependency (M5 / M8) & resolution path |
| :--- | :--- | :--- |
| **AC-M4.1** — four flag families detected via LLM semantic analysis **plus** hardcoded checks; quote + rupee impact + severity | **PARTIAL (deterministic local matcher PASS; LLM semantic pass deferred to M8)** | All four families (`bundled_insurance`, `penal_charges`, `foreclosure_lockin`, `cooling_off`), clause quotes, deterministic rupee impacts and severities are implemented and tested (`rbi-audit.test.ts`), alongside the hardcoded checks. **M8 dependency (AC-M8.2 / AC-M8.3 / AC-M8.5):** the Gemini 2.5 Flash structured-output semantic auditor and FastAPI orchestration endpoint (`/api/audit`) do not exist in M4 and no Gemini credentials are configured. Rather than fabricating AI output, `detection` is explicitly typed as `"clause_text_match"`. M8 will wire the FastAPI regulatory grounding auditor alongside these deterministic checks. |
| **AC-M4.2** — 3-working-day validity, cooling-off disclosure, no unstated charges | **PASS** | All three hardcoded checks run in `rbi-audit.ts` with official RBI citations (`kfsValidity`, `digitalLendingCoolingOff`, `kfsUnstatedCharges`) and are verified by unit tests. |
| **AC-M4.3** — `See in PDF` breakpoint mechanism and coordinate highlight | **PASS for digital PDFs (PARTIAL for scanned images — deferred to M8)** | Desktop split-screen drawer and mobile bottom sheet render the actual PDF page via PDF.js and highlight the exact cited clause using coordinates computed from page text (`findClauseBox`) or fixture coordinates. **M8 dependency (AC-M8.2):** scanned PDFs and WhatsApp screenshots without selectable text require M8 Tier 2 Gemini Vision / OCR bounding-box extraction; in M4, image uploads honestly report filename-only local status without fabricating coordinates. |
| **AC-M4.4** — exact checklist strings in order at ~0.4s/step, no spinner | **PASS** | `400 / 800 / 1200ms` timers advance through the three exact strings with amber active / mint completed indicators and zero generic spinners. |
| **AC-M4.5** — sticky CTA uses actual EMI, 390px thumb reach, navigates to Screen 2 with context | **PASS** (verified after M5; commit `57faca7`) | Sticky CTA copy (`Check If My Monthly Budget Can Handle ₹5,000/mo →`), actual EMI interpolation and 390px thumb reach pass from M4. The M5 commit replaces the `/budget` placeholder with the complete Pocket Reality & Live Stress Sandbox; the hand-off now preserves `emi`, `principal`, `tenure`, `deductions`, `apr` and the real audit findings, and `[Edit Loan]` returns to Screen 1 with those figures. Evidence: `web/artifacts/m4/pass{1,2,3}-budget-context-{desktop,mobile}.png`, `web/artifacts/m5/diagnostics.json` (30/30 checks) and `docs/BUILD_LOG_M5.md`. |
| **AC-M4.6** — Playwright evidence at 1440px and 390px after each pass | **PASS** | Three passes × four states × two viewports = 24 screenshots in `web/artifacts/m4/`; `diagnostics.json` reports no overflow, no sub-48px targets and no banned strings. |

## Verification

- `npm run typecheck` — PASS.
- `npm run lint` — PASS.
- `npm test` — PASS, 53 tests in 8 files.
- `npm run build` — PASS; `/budget` is Partial Prerender with streamed `searchParams`.
- `node scripts/capture-m4.mjs --base=http://localhost:3000` — 24/24 states clean: `overflow=false`, `smallTargets=[]`, `bannedFound=[]`, citation highlight present in all six citation states, budget URL preserved in all six CTA states.
- Browser console after the final dev restart: 0 app errors on the audit, citation and budget routes.

## Screenshot evidence

- Checklist: `web/artifacts/m4/pass{1,2,3}-checklist-{desktop,mobile}.png`
- Audit verdict and flags: `web/artifacts/m4/pass{1,2,3}-audit-{desktop,mobile}.png`
- PDF citation: `web/artifacts/m4/pass{1,2,3}-citation-{desktop,mobile}.png`
- Budget context: `web/artifacts/m4/pass{1,2,3}-budget-context-{desktop,mobile}.png`
- Additional inspected: `web/artifacts/m4/manual-audit-390.png`, `manual-citation-1440.png`, `manual-citation-390.png`, `manual-budget-context-390.png`.
- Diagnostics: `web/artifacts/m4/diagnostics.json`

## Visual QA fixes made during verification

- Corrected PDF.js rendering so the page is not mirrored and the cited clause is highlighted by text-located coordinates.
- Guarded the PDF render effect against StrictMode double invocation.
- Gave official-source links 48px touch targets after diagnostics flagged them.
- Wrapped budget `searchParams` in `<Suspense>` to remove the Next.js prerender warning.
