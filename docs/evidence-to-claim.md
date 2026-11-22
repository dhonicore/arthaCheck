# ArthaCheck — evidence-to-claim table

Purpose: link each claim the college may ask about to the evidence we have, and name the proof still
missing. Status values: **Supported** (direct evidence in the repo), **Partly** (some evidence, with
a gap), **Not yet** (no evidence beyond reasoning). Do not state any claim marked Not yet as a finding.

Date of status: 2026-11-22. Survey and usability results: **none collected yet**.

## Problem validation

| Claim we can make | Existing evidence | Missing proof | Status |
|---|---|---|---|
| Households find it hard to work out money left after expenses and an EMI. | `BUILD_PLAN.md` §2.1 (reasoning and cash-flow formula); the formula is implemented and tested (`server/tests/calculations.test.ts`). | Survey Q2–Q3 from 12–20 valid respondents (`docs/survey-questions.md`; `docs/evaluation-template.csv` is empty). | Not yet (hypothesis) |
| Loan KFS terms are hard to understand. | `BUILD_PLAN.md` §2.2 cites the RBI KFS requirement for covered loans; the app extracts KFS fields for review. | Survey Q4–Q5 showing which terms respondents find hard. | Not yet |
| Scheme discovery and eligibility are hard for people seeking help. | `BUILD_PLAN.md` §2.3 and §3.1 (public portals ask for profile details; no finding from our own users). | Survey Q6–Q7; at least 50% of scheme seekers must report discovery/eligibility difficulty. | Not yet |
| Users can complete the core path (budget → KFS → EMI impact → scheme pointer). | Developer-run automated tests (71 passing) and browser smoke tests in `docs/M2_REPORT.md` and `docs/M3_AUDIT.md`. These were run by the developer, not by participants. | Five-person usability test (`docs/usability-test-script.md`); target 4 of 5 passing. | Partly |

## Innovation

| Claim we can make | Existing evidence | Missing proof | Status |
|---|---|---|---|
| The app joins household cash flow, KFS candidates, loan impact, and scheme pointers in one reviewable flow. | `BUILD_PLAN.md` §4 (prior-art context); screens in `client/src/pages/`; `docs/M2_REPORT.md`. | A structured comparison with existing tools, run with users; the comparison in `docs/EVALUATION_SUMMARY.md` is a design contrast only. | Partly |
| Every displayed number is traceable to its inputs and formula. | "Show your work" in `client/src/pages/LoanImpact.tsx`; formula tests in `server/tests/loanImpact.test.ts`. | Participant evidence that users can trace a number (T3 in the usability script). | Partly |
| Extracted values are never trusted until the user confirms them. | `server/tests/kfsReview.test.ts`, `server/tests/m2Workflow.test.ts` (unconfirmed EMI is refused). | None for the technical claim; user comprehension is in T2. | Supported |
| Arithmetic and eligibility logic are deterministic, with no LLM in the loop. | Pure TypeScript engines in `server/src/services/`; no AI dependency in `server/package.json`. | None needed for the design claim. | Supported |

## Relevance

| Claim we can make | Existing evidence | Missing proof | Status |
|---|---|---|---|
| The scheme screen uses official sources for the schemes it shows. | `docs/source-log.md`: 5 of 15 rulesets verified against official pages with exact conditions and access dates; 10 unverified; 5 official links broken. | Verifying the remaining 10 rulesets; re-checking all links just before any presentation. | Partly |
| The tool addresses a need that real people report. | Plan §3 framing only. | Survey Q8 (at least 60% rate the tool 4 or 5) and Q9 (first-feature choice). | Not yet |
| The scheme results are preliminary, not decisions. | Banner and per-card notices (`client/src/pages/SchemeResults.tsx`); no-eligibility wording checked in `docs/M3_AUDIT.md`. | T4 in the usability script: participants must state that official verification is still needed. | Partly |

## Social impact

| Claim we can make | Existing evidence | Missing proof | Status |
|---|---|---|---|
| Data stays on the user's device and can be deleted completely. | Local SQLite and gitignored uploads; `server/tests/privacy.test.ts`; Privacy page. | Independent privacy review; user understanding of the Privacy page (survey Q10 and observations). | Partly |
| The tool could help households make more informed loan decisions. | Design rationale in `BUILD_PLAN.md` §1; no outcome data. | Before-and-after comprehension or decision data from real users. Do not claim impact without it. | Not yet |
| The tool could make official scheme checks easier to find. | Official links and official-only checks on each card. | Measured link-following and task completion from users, plus working links for all 15 schemes. | Not yet |

## Claims to avoid until evidence exists

- Any survey finding, percentage, or "users said" statement before real responses are entered.
- Any usability completion rate before five real participants have been tested.
- "Eligible", "approved", "you will get", or any scheme outcome.
- Any accuracy figure for extraction or scheme rules beyond the fixture tests.
- Any social-impact or adoption number.

## Where the numbers come from

- Survey and usability counts: `npm run validation:summary` reads `docs/evaluation-template.csv`.
- Automated tests: `npm test`.
- Source checks: `docs/source-log.md`.
