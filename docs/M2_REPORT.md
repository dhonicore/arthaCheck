# M2 (KFS review) audit — PASS

**Date:** 2026-11-22 · **Scope:** Day 10 audit/verification only. Fictional data only.
No OCR, no schemes, no Day 11+ features were implemented.

## Workflow verified

| Step | Result |
|---|---|
| Upload fictional text-based KFS PDF | 201; selectable text extracted; stored under a random filename in gitignored `server/uploads/` |
| Eight extracted candidates returned | lender, principal, interest rate, APR, tenure, EMI, processing fee, repayment-schedule presence; every non-null candidate has a source snippet and `high`/`medium`/`low` confidence; all marked `extracted` |
| Explicit EMI correction via **Enter manually → Confirm and save** | extracted ₹3,470 → confirmed ₹5,000; provenance changed to `user_edited` |
| Refresh | confirmed EMI and `user_edited` provenance persisted; the other fields stayed `extracted` |
| Loan impact from confirmed value | ₹40,000 income, ₹27,000 essential expenses (includes the ₹3,000 existing EMI once), ₹4,000 savings, ₹5,000 new EMI → **current surplus ₹9,000; surplus after loan ₹4,000; total EMI burden 20%**; inputs and all three formulas visible |
| Deletion | 204; local file and database record removed; candidates and impact then return 404 |

## Edge cases verified

- Invalid PDF (wrong signature) → 400; wrong extension → 400; wrong MIME → 400; >5 MB → 413; nothing stored.
- Blank PDF → all eight candidates `null`, message “No selectable text found—enter values manually”; impact refused.
- KFS with no EMI label → EMI candidate `null`; impact refused.
- Extracted-but-unconfirmed EMI → impact returns 400 (“No user-confirmed EMI…”), so extracted values are never silently trusted.
- Existing EMI is included once in `essentialExpenses` and separately in the burden numerator; no double-counting (₹3,000 + ₹5,000) / ₹40,000 = 20%.

## Checks

- `npm run typecheck` — passed
- `npm test` — **47/47 passed** across 9 files (new `tests/m2Workflow.test.ts` covers the whole workflow end to end)
- `npm run build` — passed
- Browser smoke test with fictional data — all steps above passed, including mobile width (390px, no horizontal overflow)

## Evidence

- `docs/m2-screenshots/m2-kfs-review.png` — eight fields, snippets, confidence, `user_edited` EMI
- `docs/m2-screenshots/m2-impact.png` — exact demo numbers, inputs, formulas, definitions
- `docs/m2-screenshots/m2-unconfirmed.png` — unconfirmed-EMI refusal
- `docs/m2-screenshots/m2-impact-mobile.png` — mobile layout

## Defects and fixes

No genuine M2 product defects were found. A type/assertion mistake in the newly added regression test itself was corrected; no application code was changed during this audit.

## Remaining manual tasks

- Two people to review a sample KFS and note where they hesitate (Day 10 research task).
- Tag/commit `m2-kfs-review` — the folder is not currently a Git repository.
- **OCR:** optional future work only. The plan allows a 90-minute feasibility time-box after M1/M2 are fully working; it is intentionally not implemented here. Text-based PDFs remain the supported path.

## Blockers

None.
