# ArthaCheck — evaluation summary (honest, pre-user-testing)

**Status:** MVP/prototype. This document reports documentary evidence and automated/audit results
only. **No survey responses were collected and no participant usability test was run.** No findings,
quotes, completion rates, or satisfaction scores have been invented.

## 1. Problem validation evidence (documentary, not participant-validated)

- Problem framing and target user are frozen in `BUILD_PLAN.md` §§2–3: households making a loan
  decision with scattered budget information, dense KFS text, and scheme rules spread across portals.
- Consent script and 10 anonymous survey questions are ready in `docs/survey-questions.md`; success
  thresholds are written there but **not yet evaluated**. The 5-person usability script is in
  `docs/usability-test-script.md`, the results calculator is `npm run validation:summary`, and the
  claim-to-evidence map is `docs/evidence-to-claim.md`.
- `docs/evaluation-template.csv` contains **headers only** — zero responses.
- Prototype usability tasks from §3.3 (five people) are **pending**.
- Official source links were checked on 2026-11-22; results are in `docs/source-log.md`.

Therefore the problem statement is a reasoned hypothesis, not a validated finding.

## 2. Implemented features (verifiable from code and tests)

| Capability | Evidence |
|---|---|
| Integer-rupee budget with variable | `server/src/services/calculations.ts`; 9 calculation tests including the ₹40,000 demo and EMI-once cases |
| Expense add/edit/delete with validation | `server/tests/validation-and-repository.test.ts`, API smoke in M3 audit |
| Local PDF upload with extension/MIME/signature/size checks, random filename | `server/tests/documents.test.ts`, `m2Workflow.test.ts` |
| Deterministic 8-field KFS candidate extraction with snippets and confidence | `server/tests/kfsParser.test.ts`, `kfsApi.test.ts` |
| Explicit correction/confirmation with `extracted` vs `user_edited` provenance | `server/tests/kfsReview.test.ts`, `m2Workflow.test.ts` |
| Loan impact from a confirmed EMI, with formulas and zero-income handling | `server/tests/loanImpact.test.ts`, `m2Workflow.test.ts` |
| 15-record versioned scheme catalogue + optional questionnaire + read-only, non-persisted results | `server/tests/catalogue.test.ts`, `schemeProfile.test.ts`, `matcher.test.ts`, `matcherApi.test.ts` |
| Complete local-data deletion with confirmation and failure reporting | `server/tests/privacy.test.ts`, M3 audit |
| Responsive UI at 390px and desktop | M3 audit browser smoke tests |

Automated status: **69/69 tests pass**; `npm run typecheck` and `npm run build` are clean.

## 3. Comparison with existing tools (from the plan, not a benchmark study)

| Existing approach | ArthaCheck's intended difference |
|---|---|
| Spreadsheet or notebook budget | Shows the exact formula and inputs for every derived number; no hidden cells |
| Banking/UPI apps | No account access or aggregation; local-only, user-entered figures |
| myScheme-style portals | A deliberately small 15-record catalogue with visible rule reasons, missing information, and official links — **not validated rule accuracy** |
| Generic legal/financial chatbots | Deterministic, pure engines compute numbers; no LLM gives advice or decides a claim |

This is a design contrast, not a measured superiority claim; no head-to-head user study was run.

## 4. Innovation

The prototype joins three normally separate artefacts — household cash flow, a loan KFS, and
scheme pointers — into one reviewable flow, with two control gates: (1) extracted values are never
trusted until the user explicitly saves them, and (2) scheme output is never a decision, only a
pointer with official-only checks. Every displayed calculation is traceable to stored inputs.
See `docs/M2_REPORT.md` for the signature "Show your work" flow.

## 5. Social impact (potential, unmeasured)

If validated with real users, the approach could help households understand whether a proposed EMI
fits their monthly cash flow before accepting a loan, and make official verification steps visible
instead of opaque. It does not promise credit access, savings, or legal outcomes, and no impact
figures are claimed here.

## 6. Honest limitations and risks

- **5 of 15 scheme rulesets are verified** (`pmjdy`, `pmsby`, `pmjjby`, `eshram`, `pmsvanidhi`) against
  current official pages on 2026-11-22, with exact conditions and URLs in `docs/source-log.md`. They
  remain simplified screening prompts, not validated eligibility checks.
- **10 of 15 rulesets remain unverified** and always return `information_only` with an explicit
  unverified-rules notice. Five official links are still broken: `ssy` (404), `pmkisan` and `mudra`
  (TLS), `pmegp` and `nsap` (DNS). See `docs/source-log.md`.
- OCR is not implemented; only selectable-text PDFs up to 5 MB work.
- No Kannada UI, no authentication, no bank/UPI integration, no auto-submission, no LLM advice.
- No real participant results: survey 0/12–20 responses; usability 0/5 participants.
- Minor clarity risk: missing facts in scheme cards use raw field keys (for example `bankAccount`).

## 7. Measure table (plan §15)

| Measure | Observed | Target |
|---|---:|---:|
| Survey sample | 0 valid responses (pending) | 12–20 |
| Budget-task completion | Not measured (pending) | ≥ 4/5 |
| KFS review completion | Not measured (pending) | ≥ 4/5 |
| Rule explanation comprehension | Not measured (pending) | ≥ 4/5 |
| Parser field recall (fictional fixture) | Fixture-based tests pass; participant recall not measured | ≥ 80% with confirmation |
| Calculation correctness | 69/69 automated tests pass | 100% |
| Source coverage | 15/15 have URL + review date; 5 rulesets verified, 10 unverified; 5 links broken | 100% live + verified |
| Critical privacy failures | 0 observed in audit/deletion tests | 0 |

## 8. Evidence

- `docs/M1` screenshots: `docs/m1-screenshots/`
- `docs/M2_REPORT.md` and `docs/m2-screenshots/`
- `docs/M3_AUDIT.md` and `docs/m3-screenshots/`
- `docs/source-log.md`, `docs/survey-questions.md`, `docs/evaluation-template.csv`
- Automated output: `npm test` 69/69; typecheck and build clean

Remaining human work is recorded as pending, not presented as completed.
