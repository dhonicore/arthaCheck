# M3 end-to-end audit — Day 14

**Date:** 2026-11-22 · **Scope:** audit only; no new features. All test data is fictional.
No Day 15 work was started.

**Later update (2026-11-22):** five schemes (`pmjdy`, `pmsby`, `pmjjby`, `eshram`, `pmsvanidhi`)
were verified against current official sources after this audit. The results below reflect the
point-in-time state before that verification; see `docs/source-log.md` for current status.

## Workflow results

| Workflow | Result | Evidence |
|---|---|---|
| Budget persistence and calculations | **PASS** | UI: income ₹40,000, savings ₹4,000, rent ₹15,000, food ₹9,000, existing EMI ₹3,000 → current surplus ₹9,000, total expenses ₹27,000, existing EMIs ₹3,000; values survived refresh. Unit tests cover golden vector, zero income, negative surplus, rounding, and EMI counted once. |
| KFS upload → extraction → correction → loan impact | **PASS** | Invalid signature → 400 understandable error; >5 MB → 413 (verified by direct API request; the browser upload tool caps uploads at 5 MiB); blank PDF → eight null candidates and “No selectable text found—enter values manually”; valid fictional PDF → eight candidates with snippets/confidence; EMI ₹3,470 corrected to ₹5,000, provenance `user_edited`, persisted after refresh; impact showed ₹9,000 current surplus, ₹4,000 after loan, 20% burden; unconfirmed EMI → 400 with guidance. |
| Scheme questionnaire and results | **PASS** | Two-step questionnaire saved optional answers; results screen rendered 15 cards with status, “Why?”, missing facts, official-only checks, source link, last-reviewed date, and the banner “Preliminary information only. Verify on the official portal before applying.” All 15 results were `information_only` with unverified-rules notices. No “eligible/guaranteed/approved” claim appeared in page text. |
| Complete local-data deletion | **PASS** | Confirmation dialog shown; deletion summary: profiles 3, expenses 4, KFS documents 3, extracted fields 10, scheme profiles 1, files removed 3. Post-delete DB counts for all five tables were 0 and the uploads directory was empty. Repeat deletion returned all zeros. Unit test covers an injected file-unlink failure: DB rows still cleared, failing file reported. |
| Invalid / negative / missing / boundary inputs | **PASS** | Negative income rejected in the UI with an inline error; API rejects text, fractional, negative and NaN rupee amounts; zero income yields burden “not available” plus a deficit shortfall message; missing answers evaluate as `unknown`, never `false`; matcher tests cover ages 18/40/50/70 and just outside each bound. |
| Mobile accessibility at 390px | **PASS** | No horizontal overflow on Budget, KFS review, Scheme results or Privacy; 44px input/button targets; every input/select had an associated label; 6 navigation tabs wrapped without clipping; results grid collapsed to one column. Desktop (1280px) used two-column panels and multi-column metrics. |
| Misleading financial/eligibility claims | **PASS** | Source grep found “eligibility” only in negating disclaimers (“not eligibility decisions”, “never eligibility confirmation”). Browser results text contained no affirmative eligibility/guarantee/approval wording. Production rules remain unverified and cannot produce `possible_match`. |

## Checks run

- `npm run typecheck` — passed (client + server).
- `npm test` — **69/69 passed** across 15 files.
- `npm run build` — passed.
- Browser smoke tests — desktop and 390px, workflows listed above, using only fictional PDFs and budgets.

## Defects fixed

None. No reproducible high-impact defect was found, so no application code was changed and no
new regression tests were required. The existing 69 tests remain the regression suite.

One audit-tool limitation: the in-app browser uploader refuses files larger than 5 MiB, so the
oversized-PDF check was exercised through the API (HTTP 413) instead of the browser.

## Remaining risks / pending human work

- All 15 scheme rulesets are **unverified**; 8 official links are broken (2× 404, 4× TLS error, 2× DNS failure). See `docs/source-log.md`. Do not present any rule as verified.
- OCR is not implemented; only text-based PDFs are supported.
- Scheme results show raw field keys (for example `bankAccount`) under “Missing information” — a minor clarity risk, not a calculation error.
- Five-person usability test from plan §3.3: **pending**. No participant results exist.
- Anonymous survey (target 12–20 responses): **pending**. `docs/evaluation-template.csv` contains headers only; no responses were fabricated.
- Tag/commit `m3-scheme-matcher`: pending; the folder is not currently a Git repository.

## Evidence

- `docs/m3-screenshots/m3-results-desktop.png` — desktop results cards, banner, unverified notices.
- `docs/m1-screenshots/`, `docs/m2-screenshots/` — earlier milestone evidence.
- `docs/M2_REPORT.md`, `docs/source-log.md` — prior audit and link-check record.
- Test output: 69/69 passing; typecheck and build clean.

## Blockers

None for the audit. Human source verification and participant-based usability/survey work remain
outstanding and are recorded as pending rather than reported as completed.
