# ArthaCheck — 3-Week MVP Build Plan

> **Project type:** Smart financial-literacy, household-budget, and document-intelligence web app for India  
> **MVP promise:** A person can enter a household budget, upload a loan Key Facts Statement (KFS) PDF, correct the extracted facts, see the EMI's effect on their budget, learn unfamiliar terms, and receive transparent *preliminary* matches from a small, official-sourced government-scheme catalogue.

## 1. Project in one minute

Many household financial decisions are made from scattered information: monthly expenses are remembered rather than totalled; loan terms are in a dense PDF; and official schemes have eligibility rules spread across many portals. ArthaCheck makes the next decision easier to understand, without pretending to be a bank, lawyer, or government authority.

It deliberately does four small things well:

1. Records income, expenses, and savings targets in one monthly household view.
2. Reads text from a loan KFS PDF and turns selected facts into editable fields.
3. Calculates the proposed EMI's effect on surplus and gives plain-language definitions.
4. Checks a short curated scheme list with visible rules, reasons, and official links.

**One-line pitch for the evaluation:** “ArthaCheck turns a household's budget and a loan KFS into a reviewable decision screen, then explains relevant official schemes using transparent rules—not unexplained recommendations.”

## 2. First principles: why this is a real problem

### 2.1 The underlying decision

Before accepting a loan, a household needs to answer: **after essential expenses, savings, and the new EMI, will money still remain?** This is a cash-flow question, not a credit-approval prediction.

Let:

- `monthlyIncome` = total stable take-home income for the household
- `essentialExpenses` = rent, food, utilities, transport, medicines, education, and existing EMI commitments
- `plannedSavings` = amount the household wants to set aside
- `newEMI` = instalment from the selected loan

Then:

```text
currentSurplus = monthlyIncome − essentialExpenses − plannedSavings
surplusAfterLoan = currentSurplus − newEMI
EMI burden (%) = (existingEMIs + newEMI) / monthlyIncome × 100
```

ArthaCheck displays the arithmetic and labels the result as a **budget signal**, not advice or approval. A negative `surplusAfterLoan` is a clear “budget does not balance” signal. A positive value is not proof that a loan is affordable; irregular income, emergencies, and debt obligations still matter.

### 2.2 Why the KFS matters

The RBI describes a KFS as key loan facts in a standardised, easy-to-understand format so a borrower can make an informed decision. For covered retail and MSME term loans, RBI directions require a KFS, including APR computation and an amortisation schedule, for new loans covered from 1 October 2024. A KFS can still be hard to read or compare with a household's own cash flow. ArthaCheck uses the document only to help the user review it; it does not alter lender documents or submit anything to a lender.

### 2.3 Why schemes belong in the same experience

Government platforms already list many schemes, but users may not know which personal facts matter or how a benefit relates to their immediate financial question. The official myScheme platform itself asks demographic and income details, then shows possible schemes. ArthaCheck narrows this to 10–20 carefully maintained national schemes and shows every question and every matching rule. It always links to the authority for the final check and application.

## 3. Problem validation plan and evidence

This section separates **credible desk evidence** from claims that must be tested with real people. Do not state that ArthaCheck has proven impact before collecting the study data.

### 3.1 Desk-research evidence (use in the report/presentation)

| Validation claim | Evidence | How ArthaCheck responds |
|---|---|---|
| Borrowers need understandable loan facts before agreement. | RBI KFS Directions require a standardised KFS, language understood by the borrower, APR computation, and amortisation schedule for covered loans. | Extract selected KFS facts, make them reviewable, and show the EMI in the user's own budget. |
| Financial inclusion and literacy are public-policy concerns. | RBI publishes a Financial Inclusion Index; DFS runs financial-inclusion and social-security schemes. | Make basic cash flow visible and explain terms without selling credit. |
| Scheme discovery requires profile information and is a recognised public need. | myScheme asks user details and offers official scheme discovery. | Use a deliberately smaller catalogue with local, explainable rule checks and authoritative links. |
| People need protection from misleading digital loan journeys. | RBI digital-lending directions require disclosures and state that LSP content should be unbiased and not use deceptive patterns. | No lender ranking, commission, advertising, lead collection, or loan application flow. |

### 3.2 Primary validation: 12–20 respondent survey

Recruit adults (18+) who help make household money decisions: classmates' families, neighbours, salaried workers, informal workers, small business owners, and students. Aim for diversity; do not collect bank statements, Aadhaar, PAN, account numbers, or loan PDFs in the survey.

**Consent script:** “This 5–7 minute voluntary student-project survey asks about general money-management experiences. Do not share account numbers, Aadhaar/PAN, exact balances, or documents. Answers are anonymous and used only in aggregated form. You may skip any question.”

**Survey questions** (Google Form or paper, anonymised):

1. Which role best describes you? Student / salaried / self-employed / informal worker / homemaker / retired / other.
2. Do you or your household write down a monthly budget? Always / sometimes / never.
3. When considering an EMI, how confident are you that you can calculate money left after expenses? 1–5.
4. Have you seen a loan KFS, sanction letter, or loan summary? Yes / no / unsure.
5. If yes, which terms are hard to understand? APR / EMI / processing fee / tenure / penal charge / other.
6. Have you ever looked for a government financial or welfare scheme? Yes / no.
7. What was difficult? Finding the right scheme / knowing eligibility / documents / application process / other.
8. Would an app that shows “why this may match” and links to official sources be useful? 1–5.
9. Which feature would you try first? Budget / KFS review / EMI impact / scheme checker / definitions.
10. What must the app never do with your data? Free text (optional).

**Success thresholds before building:** at least 12 valid responses; at least 50% report budgeting only “sometimes/never” *or* confidence ≤3; at least 50% of scheme seekers report a discovery/eligibility difficulty; and at least 60% rate the proposed tool 4 or 5. Record results honestly even if a threshold is missed; revise the problem statement rather than changing responses.

### 3.3 Prototype usability test (5 people)

Give each participant a fictional household and sample KFS. Ask them to (a) add an expense, (b) correct the EMI field, (c) tell you the surplus after loan, and (d) explain why a scheme result is only preliminary. Success is 4/5 people completing all tasks without help and correctly stating that official verification is still required.

## 4. What is innovative and what already exists

ArthaCheck is **not** the first budget app, OCR tool, or government-scheme directory. Its defensible small innovation is the connection between them:

```text
Official KFS PDF → editable loan facts → household cash-flow impact
                                      ↘ plain-language definitions
Profile answers → visible scheme rules → “possible match / needs info / no match” + official link
```

The innovation is *transparent, user-correctable decision support*: each extracted value keeps its source/edited status; each scheme result names the rule that passed or failed. This is safer and more demonstrable than claiming AI can decide eligibility or affordability.

## 5. MVP scope

### In scope

- One responsive web interface, English first (simple language; optional Hindi labels only if time remains).
- Local demo profile: income, category-based expenses, planned savings, and existing EMIs.
- Upload one text-based KFS PDF; extract text, locate candidate values, and let the user edit all facts.
- Optional OCR spike only for a scanned sample PDF, clearly marked as experimental.
- EMI calculation, remaining surplus, simple burden indicator, and definitions.
- A 15-scheme curated catalogue with a small profile questionnaire and deterministic rule matching.
- Local SQLite persistence, deletion button, sample/demo data, tests, and an evaluation log.

### Explicitly out of scope (say this during the viva)

- Loan approval, credit scoring, lender comparison/ranking, underwriting, investment advice, or insurance selling.
- Applying for a scheme, submitting documents, scraping portals, or claiming official eligibility.
- Aadhaar/PAN/bank-login collection, account aggregation, payment initiation, or cloud storage of sensitive documents.
- Every central/state scheme, multilingual OCR, handwriting recognition, chatbots, generative legal/financial advice, and production-grade authentication.
- Automatically trusting extracted PDF values. The user must review and save corrections.

## 6. User stories and acceptance criteria

| User story | Acceptance criterion |
|---|---|
| As a household member, I can see whether my monthly plan balances. | Saving a profile with income, expenses, savings, and existing EMIs shows current surplus using the displayed formula. |
| As a borrower, I can review a KFS without retyping everything. | A text-based sample KFS PDF produces candidate fields for principal, APR/interest rate, tenure, EMI, fees, and lender when present; missing values are shown as “not found,” not invented. |
| As a user, I can fix extraction mistakes. | Every candidate field is editable; after save it displays `Edited by user` or `Extracted from PDF` and the recalculated budget uses the saved value. |
| As a user, I can understand the practical EMI effect. | Selecting a saved loan shows new EMI, surplus after loan, EMI burden, and a plain warning if surplus is negative. |
| As a citizen, I can see why a scheme might apply. | Each result says `Possible match`, `Needs information`, or `Not matched`, lists the exact rule checks, and opens an official source. |
| As a privacy-conscious user, I can remove my data. | “Delete my local data” removes profile, budgets, loans, and uploaded PDF/text from local storage after a confirmation. |

## 7. Architecture

### 7.1 Simple deployment shape

```text
Browser (React + TypeScript)
  ├─ Budget, loan-review, scheme-checker screens
  └─ Calls a small local API
             │
Node.js + Express API
  ├─ Budget calculator (pure functions)
  ├─ PDF text extractor (PDF.js)
  ├─ KFS field candidate parser (rules/regex)
  ├─ Scheme rule matcher (pure functions + versioned JSON)
  └─ SQLite repository
             │
SQLite database + temporary local PDF upload folder
```

For a college demo, run browser and API on the same laptop. The backend is useful because PDF parsing and file deletion stay out of the browser and the exact same rules can be tested. No cloud service is required.

### 7.2 Data flow

1. User enters or updates the household budget; API validates non-negative numbers and stores categories.
2. User uploads a PDF; API checks MIME type, size, and extension, extracts text, then returns candidate facts and confidence labels.
3. User confirms/corrects facts; API stores values and provenance (`extracted` or `user_edited`).
4. Front end calls the pure EMI/budget calculator and shows the exact inputs used.
5. User answers a minimal scheme profile; matcher evaluates JSON rules in order and returns result, reasons, missing facts, source URL, and catalogue version.

### 7.3 KFS parser: deliberately modest

Support only text-based PDFs in the required MVP. Search extracted text for labels such as `Loan Amount`, `APR`, `Annual Percentage Rate`, `EMI`, `Equated Monthly Instalment`, `Tenor/Tenure`, `Processing Fee`, and `Lender`. Use nearby currency/percentage/month values as **candidates**. Never silently calculate a missing APR, tenure, or fee. Store the raw extracted text only as long as needed for the local demo.

OCR is a time-boxed optional spike: use Tesseract.js on one image-based PDF only after all core acceptance tests pass. Put its output behind `Experimental OCR`; it must still require manual confirmation. Do not make OCR a Week 1 dependency.

## 8. Chosen stack (small and beginner-friendly)

| Layer | Choice | Why |
|---|---|---|
| UI | React + Vite + TypeScript + plain CSS | Fast development, typed forms, no design-system dependency. |
| API | Node.js + Express + TypeScript | Easy REST API and file upload handling. |
| Database | SQLite with `better-sqlite3` | One local file; no server/account needed. |
| PDF text | `pdfjs-dist` | Extracts embedded PDF text locally. |
| Upload | `multer` | Small, well-known Express upload middleware. |
| Tests | Vitest | One simple test runner for calculation and rule logic. |
| Optional only | `tesseract.js` | OCR spike after core app works; omit if time is tight. |

**Avoid for this MVP:** microservices, Docker, Firebase/Supabase, payment APIs, a vector database, a chatbot, an LLM API, web scraping, Redux, Tailwind/component libraries, and production authentication. The “new technology” demonstration is document intelligence with auditable, deterministic rules—not complexity for its own sake.

## 9. Suggested folder structure

```text
arthacheck/
├── README.md
├── .gitignore                     # ignores data/, uploads/, .env
├── package.json                   # root helper scripts only
├── client/
│   ├── src/
│   │   ├── pages/                 # Dashboard, Budget, LoanReview, Schemes, Privacy
│   │   ├── components/            # FormField, MoneyInput, RuleResult, DefinitionTip
│   │   ├── lib/api.ts
│   │   ├── lib/calculations.ts    # display helpers only; tested logic may be shared
│   │   └── styles/
│   └── public/sample-kfs.pdf      # fictional, non-sensitive
├── server/
│   ├── src/
│   │   ├── index.ts
│   │   ├── routes/                # budget.ts, loans.ts, schemes.ts, privacy.ts
│   │   ├── services/              # pdfText.ts, kfsParser.ts, calculations.ts, matcher.ts
│   │   ├── data/schemes.v1.json
│   │   ├── db/                    # schema.sql, repository.ts
│   │   └── types.ts
│   ├── tests/                     # calculations.test.ts, matcher.test.ts, kfsParser.test.ts
│   ├── data/arthacheck.db         # gitignored runtime database
│   └── uploads/                   # gitignored, temporary PDFs
└── docs/
    ├── survey-questions.md
    ├── evaluation-template.csv
    ├── source-log.md
    └── demo-script.md
```

## 10. Data model

| Entity | Essential fields |
|---|---|
| `profile` | `id`, `monthly_income`, `planned_savings`, `created_at` |
| `expense` | `id`, `profile_id`, `category`, `amount`, `is_existing_emi` |
| `loan_document` | `id`, `original_name`, `uploaded_at`, `text_extracted_at`, `file_path` |
| `loan_field` | `id`, `document_id`, `field_name`, `value`, `unit`, `provenance`, `source_snippet`, `confidence` |
| `scheme_profile` | `profile_id`, `age`, `gender`, `state`, `occupation`, `annual_income_band`, `bank_account`, `farmer`, `worker_type`, `category`, `disability`, `urban_rural` |
| `scheme_result` | `scheme_id`, `catalogue_version`, `status`, `reasons_json`, `missing_facts_json`, `shown_at` |

Use amounts in whole rupees (integer) to avoid decimal money errors. Use a date/version in every scheme record, for example `catalogueVersion: "2026-11-22"`, and show “rules checked on” in the UI.

## 11. Curated official scheme catalogue (15 records)

The MVP should load exactly these records from `schemes.v1.json`. A **possible match is never eligibility confirmation**. Rules below are intentionally simplified; link to the authority and say “check official conditions, documents, quotas, and current dates before applying.” Verify every rule against the linked official page immediately before the demo because schemes change.

| ID | Scheme | Minimal transparent MVP rule | Official starting point |
|---|---|---|---|
| `pmjdy` | Pradhan Mantri Jan-Dhan Yojana | `bank_account == false` → show as “may help open a basic bank account”; otherwise show information only. | [Department of Financial Services](https://financialservices.gov.in/beta/en/pmjdy) |
| `pmsby` | Pradhan Mantri Suraksha Bima Yojana | age 18–70 **and** bank/post-office account. | [Official rules (PDF)](https://jansuraksha.gov.in/Files/PMSBY/English/Rules.pdf) |
| `pmjjby` | Pradhan Mantri Jeevan Jyoti Bima Yojana | age 18–50 **and** bank/post-office account. | [Jan Suraksha portal](https://jansuraksha.gov.in/) |
| `apy` | Atal Pension Yojana | age 18–40 **and** bank/savings account; show “check current tax-status and other conditions.” | [PFRDA/APY](https://www.pfrda.org.in/) |
| `ssy` | Sukanya Samriddhi Account | profile indicates parent/guardian of a girl child under 10; show account-opening conditions as “verify.” | [India Post small-savings schemes](https://www.indiapost.gov.in/Financial/pages/content/post-office-saving-schemes.aspx) |
| `pmkisan` | PM-KISAN | profile says eligible landholding farmer; label “needs official land/beneficiary validation.” | [PM-KISAN portal](https://pmkisan.gov.in/) |
| `pmfby` | Pradhan Mantri Fasal Bima Yojana | profile says farmer; show state/crop/season checks as missing information. | [PMFBY portal](https://pmfby.gov.in/) |
| `eshram` | e-Shram | profile says unorganised worker; require age/occupation confirmation in official flow. | [e-Shram portal](https://eshram.gov.in/) |
| `pmsvanidhi` | PM SVANidhi | profile says street vendor; show local-body/certificate verification needed. | [PM SVANidhi](https://pmsvanidhi.mohua.gov.in/) |
| `pmvishwakarma` | PM Vishwakarma | profile says traditional artisan/craftsperson; show trade and verification required. | [PM Vishwakarma](https://pmvishwakarma.gov.in/) |
| `mudra` | Pradhan Mantri MUDRA Yojana | profile says micro/small non-farm income activity or business need; status is “information, lender decides.” | [MUDRA](https://www.mudra.org.in/) |
| `standupindia` | Stand-Up India | woman **or** SC/ST profile **and** greenfield enterprise intention; lender and scheme conditions remain required. | [Stand-Up Mitra](https://www.standupmitra.in/) |
| `pmegp` | Prime Minister's Employment Generation Programme | profile says new micro-enterprise intention; show age/education/project/category requirements as further official checks. | [KVIC PMEGP](https://kviconline.gov.in/pmegpeportal/pmegphome/index.jsp) |
| `pmay_u` | PMAY–Urban 2.0 | urban household **and** housing need; income/category/property criteria are “needs information.” | [PMAY–Urban](https://pmay-urban.gov.in/) |
| `nsap` | National Social Assistance Programme | profile indicates old age/widow/disability and low-income context; exact state and programme criteria must be verified. | [NSAP](https://nsap.nic.in/) |

### 11.1 Rule-result contract

Each scheme returns one of these statuses:

- **Possible match:** every minimal MVP rule answered and passed. It is a pointer, not a decision.
- **Needs information:** no known failing rule, but a required answer or an official-only condition is missing.
- **Not matched:** a known minimal rule failed. Display the rule, not just a red badge.
- **Information only:** scheme is useful to read about but the MVP should not model enough rules to pre-screen it.

Example JSON (human-readable and easy to audit):

```json
{
  "id": "pmsby",
  "name": "Pradhan Mantri Suraksha Bima Yojana",
  "sourceUrl": "https://jansuraksha.gov.in/Files/PMSBY/English/Rules.pdf",
  "lastReviewed": "2026-11-22",
  "questions": ["age", "hasBankOrPostOfficeAccount"],
  "rules": [
    {"field": "age", "operator": "betweenInclusive", "value": [18, 70], "reason": "The profile age is between 18 and 70."},
    {"field": "hasBankOrPostOfficeAccount", "operator": "equals", "value": true, "reason": "The profile indicates an eligible account."}
  ],
  "officialOnlyChecks": ["Current enrolment terms and account/provider conditions"]
}
```

## 12. Definitions shown in the app

Keep definitions short, visible next to the result, and source-linked where possible.

| Term | Plain-language definition |
|---|---|
| EMI | The fixed periodic amount paid toward a loan; it includes principal and interest. |
| Principal | The money borrowed before interest and some charges. |
| Interest rate | The price charged for borrowing, expressed as a percentage. |
| APR | A yearly cost measure that includes interest and applicable charges; compare it carefully with the KFS. |
| Tenure | How long the loan lasts, usually in months or years. |
| Processing fee | A charge for processing the loan, if stated by the lender. |
| Amortisation schedule | A payment-by-payment table showing principal, interest, and balance over time. |
| Surplus | Money remaining after the planned income, expenses, savings, and loan payments. |
| Penal charge | A charge that may apply for a specified non-compliance; check the KFS/loan agreement for the exact trigger. |

## 13. Three-week delivery schedule

Assumption: 15 focused working days, roughly 2–3 hours/day. Finish the “must pass” checks before optional polish. Commit at the end of each day with a short message.

### Milestone map

| Milestone | Due | Proof |
|---|---:|---|
| M0: problem and sample data frozen | Day 1 | Survey form, source log, fictional KFS PDF. |
| M1: budget workflow works | Day 5 | Saved budget + tested surplus calculation. |
| M2: KFS review works | Day 10 | PDF → editable fields → budget impact demo. |
| M3: scheme matching works | Day 13 | 15 versioned records + reasoned results. |
| M4: evaluation-ready MVP | Day 15 | Tests, usability results, demo recording/slides. |

### Week 1 — foundation and household budget (Days 1–5)

#### Day 1 — frame the project

- [ ] Create a private Git repository and add the folder structure above.
- [ ] Write the final problem statement, MVP promise, and out-of-scope list in `README.md`.
- [ ] Create `docs/source-log.md` with the authoritative URLs in section 17.
- [ ] Create the anonymous survey form using the questions in section 3.2.
- [ ] Make one fictional household example and one fictional text-based KFS PDF; do not use real personal documents.
- [ ] Sketch four screens on paper: Dashboard, Budget, Loan Review, Scheme Checker.

**Done when:** someone can read the README and know exactly what will and will not be built.

#### Day 2 — scaffold and database

- [ ] Initialise React/Vite/TypeScript client and Express/TypeScript server.
- [ ] Add only the dependencies listed in section 8 (skip OCR).
- [ ] Configure a client API base URL and a `/health` endpoint.
- [ ] Create SQLite schema for `profile`, `expense`, `loan_document`, and `loan_field`.
- [ ] Add `.gitignore` for database, `uploads/`, `.env`, and real PDFs.
- [ ] Seed a fictional demo profile only through a named development script.

**Done when:** `npm run dev` opens the UI, `/health` returns OK, and a local database file is created outside Git.

#### Day 3 — budget API and calculations

- [ ] Implement create/read/update budget profile endpoints.
- [ ] Implement expense add/edit/delete endpoints with category validation.
- [ ] Write pure functions for `currentSurplus`, `surplusAfterLoan`, and `emiBurden`.
- [ ] Reject negative amounts, NaN, text money values, and income of zero when computing percentage burden.
- [ ] Write at least six unit tests: normal case, zero income, no expenses, negative surplus, rounding, and existing EMI inclusion.

**Done when:** tests show exact results for the fictional household and invalid inputs return understandable errors.

#### Day 4 — budget UI

- [ ] Build income, savings, and category expense form with rupee labels.
- [ ] Show total essentials, existing EMIs, planned savings, and current surplus.
- [ ] Add/edit/delete expenses without a page reload.
- [ ] Add a definition tooltip or “What does this mean?” drawer for surplus and EMI burden.
- [ ] Test layout at a narrow phone width and normal laptop width.

**Done when:** a user can enter the fictional household in under three minutes and explain the current surplus.

#### Day 5 — budget milestone and research collection

- [ ] Run the survey with the consent text; save only anonymous aggregate responses.
- [ ] Summarise results in a small table: sample size, budget habit, confidence, KFS awareness, scheme difficulty, feature interest.
- [ ] Fix the three most confusing UI labels from one peer walkthrough.
- [ ] Record a 60-second screen capture or screenshots of M1.
- [ ] Tag/commit `m1-budget`.

**Done when:** M1 acceptance criteria and calculation tests pass, and survey data has begun.

### Week 2 — KFS document intelligence and loan impact (Days 6–10)

#### Day 6 — safe local PDF intake

- [ ] Add an upload endpoint allowing one PDF up to 5 MB for the demo.
- [ ] Validate extension, MIME type, and actual PDF signature; reject all other file types.
- [ ] Generate a random stored filename; never use the original filename as a path.
- [ ] Extract text using `pdfjs-dist`; report “No selectable text found—enter values manually” rather than failing silently.
- [ ] Add a delete endpoint that removes the database record and local file.

**Done when:** the fictional KFS extracts text; an image file renamed `.pdf` and an oversized file are rejected.

#### Day 7 — candidate KFS parser

- [ ] Implement label-based candidate extraction for lender, principal, rate/APR, tenure, EMI, processing fee, and repayment schedule presence.
- [ ] Store source snippet and parser confidence (`high`, `medium`, `low`) for each candidate.
- [ ] Return `null`/“not found” when a field has no reliable candidate.
- [ ] Build parser fixtures for two differently formatted fictional KFS text samples.
- [ ] Write tests for currency formats, `%`, months/years, missing fields, and duplicate label candidates.

**Done when:** no test makes up a financial value; candidates always show a snippet or source reference.

#### Day 8 — review-and-correct UI

- [ ] Build upload/drop zone with a privacy warning: “Use a demo or your own document; data stays on this device.”
- [ ] Show candidate values in editable fields with source snippet and confidence.
- [ ] Add `Confirm and save` plus `Enter manually` path.
- [ ] Store provenance: `extracted` until edited, then `user_edited`.
- [ ] Show a clear message that extraction can be wrong and the original KFS remains authoritative.

**Done when:** changing EMI from the extracted value to a user value visibly changes provenance and saves after refresh.

#### Day 9 — EMI impact and definitions

- [ ] Load current budget plus selected confirmed loan.
- [ ] Display formula inputs, current surplus, new EMI, surplus after loan, and burden percentage.
- [ ] Add conditional copy: negative surplus = “Your planned monthly budget is short by ₹X”; zero/positive = “This only reflects the numbers entered; it is not approval or advice.”
- [ ] Display definitions from section 12.
- [ ] Test all result states with three fictional profiles.

**Done when:** a reviewer can trace every displayed number back to an input.

#### Day 10 — KFS milestone and optional OCR decision

- [ ] Demonstrate upload → candidates → edit → save → EMI impact using only sample data.
- [ ] Run KFS parser tests and manual invalid-upload tests.
- [ ] Ask two people to review a sample KFS; note where they hesitate.
- [ ] Time-box OCR feasibility to 90 minutes. Add it only if M1/M2 work fully; otherwise log it as future work.
- [ ] Tag/commit `m2-kfs-review`.

**Done when:** the core KFS path works without OCR and every extracted field is correctable.

### Week 3 — scheme matcher, evaluation, and presentation (Days 11–15)

#### Day 11 — catalogue and profile questions

- [ ] Create `schemes.v1.json` with the 15 records in section 11 and `lastReviewed` dates.
- [ ] Verify each source link opens and record the check date in `source-log.md`.
- [ ] Implement only fields needed by the curated rules; mark all others optional.
- [ ] Build a short progressive scheme questionnaire; explain why each optional answer is requested.
- [ ] Never ask for Aadhaar/PAN/account number, exact income, or documents.

**Done when:** the catalogue is valid JSON and every record has a source, review date, and official-only caveat.

#### Day 12 — deterministic matching engine

- [ ] Implement operators such as `equals`, `betweenInclusive`, and `oneOf` as pure functions.
- [ ] Return a result status, passing/failing reasons, missing facts, official-only checks, and source URL.
- [ ] Write unit tests for a match, a definite non-match, missing age, and a rule boundary (ages 18, 40, 50, 70).
- [ ] Add test profiles for a street vendor, unorganised worker, woman entrepreneur, farmer, and urban household.
- [ ] Ensure the matcher cannot return “eligible.”

**Done when:** test output is predictable, readable, and cites the exact rule.

#### Day 13 — scheme UI and privacy controls

- [ ] Build results cards with status, “Why?”, missing information, official link, and last-reviewed date.
- [ ] Add a banner: “Preliminary information only. Verify on the official portal before applying.”
- [ ] Add Privacy page: local-only storage, what is stored, no data sharing, how to delete.
- [ ] Implement `Delete my local data` with a confirmation and verify uploaded sample file deletion.
- [ ] Tag/commit `m3-scheme-matcher`.

**Done when:** a user can see why PMSBY is possible/not matched/needs info without interpreting hidden logic.

#### Day 14 — evaluate and harden

- [ ] Conduct the 5-person usability test from section 3.3 using fictional profiles.
- [ ] Record completion, errors, time, and participant understanding of the disclaimer.
- [ ] Calculate metrics in section 15; make only evidence-based claims.
- [ ] Re-run all unit tests and the end-to-end manual test checklist.
- [ ] Fix only high-impact issues: wrong calculation, unclear disclaimer, upload failure, or inaccessible button/label.

**Done when:** core task completion is at least 4/5 or the presentation openly identifies the limitation and planned fix.

#### Day 15 — demo package

- [ ] Freeze the demo dataset and sample KFS; do not use live personal data.
- [ ] Prepare 5–7 slides using the outline in section 16.
- [ ] Rehearse the 5-minute demo twice offline.
- [ ] Take screenshots and save test/evaluation evidence.
- [ ] Write README setup steps, known limitations, source list, and reset-demo-data command.
- [ ] Tag/commit `m4-demo-ready` and make a zipped local backup.

**Done when:** the project can be started, demonstrated, and defended from a clean machine or a rehearsed local setup.

## 14. Test plan and release checklist

### Automated tests (minimum 18)

- [ ] Six budget-calculation cases (section 13, Day 3).
- [ ] Five KFS parser cases: currency, percent, tenure, missing value, duplicate label.
- [ ] Five scheme cases: possible match, no match, missing answer, age lower boundary, age upper boundary.
- [ ] One invalid upload test.
- [ ] One deletion test (record + local file).

### Manual end-to-end checklist

- [ ] Fresh browser opens the Dashboard with no errors.
- [ ] A fictional budget saves and persists after refresh.
- [ ] Existing EMI is not counted twice as a normal expense and loan EMI.
- [ ] Fictional text PDF uploads; source text is not shown to another user/account.
- [ ] Every extracted field is editable and shows correct provenance after save.
- [ ] A negative budget shows the exact deficit, not an alarming financial claim.
- [ ] A scheme card always shows status, reasons, official link, and disclaimer.
- [ ] Official source links open in a new tab.
- [ ] Delete data removes profile, loans, results, and local uploaded file.
- [ ] Keyboard tab order works for main forms; labels describe inputs; colour is not the only status signal.

### Release gate

Do not present the app as complete unless all these are true:

- All automated tests pass.
- The four core paths work with fictional sample data.
- No app screen uses “eligible,” “approved,” “safe loan,” or “recommended lender.”
- Every scheme record has a live official URL and last-reviewed date.
- Privacy/deletion behaviour has been tested.

## 15. Measurable evaluation

Report a small table of observed results, not broad claims.

| Measure | How to calculate | Target |
|---|---|---:|
| Survey sample | Count valid anonymous survey responses | 12–20 |
| Budget-task completion | users completing budget task / 5 | ≥ 4/5 |
| KFS review completion | users who locate/correct EMI and read impact / 5 | ≥ 4/5 |
| Rule explanation comprehension | users who say a scheme result is preliminary / 5 | ≥ 4/5 |
| Parser field recall | correctly extracted target fields / fields present in fictional KFS | ≥ 80%, with manual confirmation required |
| Calculation correctness | passing calculation tests / total tests | 100% |
| Source coverage | catalogue records with official URL + review date / 15 | 100% |
| Critical privacy failures | sensitive data leaving local machine or failing deletion | 0 |

Keep an evaluation sheet with `participant code`, `task`, `completed`, `time seconds`, `needed help`, `error/observation`, and `disclaimer understood`. Do not record names or personal financial data.

## 16. Five-minute demonstration script

**Setup:** use `Demo Household A`: monthly income ₹40,000; essentials ₹24,000; existing EMI ₹3,000; planned savings ₹4,000. Its current surplus is ₹9,000. Use a fictional KFS with a ₹5,000 EMI.

1. **0:00–0:35 — problem:** “A budget, a loan PDF, and scheme information usually live separately. This prototype brings only the decision-critical facts together and keeps the user in control.”
2. **0:35–1:15 — budget:** enter/show the demo household. Point to the displayed formula and ₹9,000 current surplus.
3. **1:15–2:25 — KFS:** upload the fictional text-based KFS. Show the extracted EMI, APR, tenure, and fee along with source snippets. Say: “These are candidates, not trusted facts.”
4. **2:25–3:05 — correction and impact:** edit EMI to ₹5,000 if needed; click save. Show `Edited by user`, then ₹4,000 surplus after loan and the burden calculation. State that it is not credit advice.
5. **3:05–4:00 — scheme matching:** enter a fictional profile (for example, 30-year-old unorganised worker with a bank account). Open a PMSBY/e-Shram card. Read the visible passing rule, any missing official check, and open its source link.
6. **4:00–4:30 — safety:** show the privacy page and deletion button. State that no loan application, credit score, banking credential, or eligibility decision is made.
7. **4:30–5:00 — validation/results:** show survey sample size, usability completion, parser recall, and the honest limitation: only 15 schemes and text-based PDFs in MVP.

## 17. Authoritative source URLs and source log

Use direct official sources in the report and application. Check them again just before submission; programme conditions and portals can change.

- [RBI: Key Facts Statement (KFS) for Loans & Advances, 15 April 2024](https://rbi.org.in/Scripts/NotificationUser.aspx?Id=12663)
- [RBI: Digital Lending Directions / borrower disclosures](https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12848)
- [RBI Financial Inclusion Index](https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=59465)
- [myScheme — Government of India scheme discovery](https://www.myscheme.gov.in/)
- [Department of Financial Services — PMJDY](https://financialservices.gov.in/beta/en/pmjdy)
- [Jan Suraksha — PMSBY/PMJJBY official portal](https://jansuraksha.gov.in/)
- [PMSBY official rules PDF](https://jansuraksha.gov.in/Files/PMSBY/English/Rules.pdf)
- [PFRDA — Atal Pension Yojana](https://www.pfrda.org.in/)
- [India Post — Small Savings Schemes / Sukanya](https://www.indiapost.gov.in/Financial/pages/content/post-office-saving-schemes.aspx)
- [PM-KISAN](https://pmkisan.gov.in/)
- [Pradhan Mantri Fasal Bima Yojana](https://pmfby.gov.in/)
- [e-Shram](https://eshram.gov.in/)
- [PM SVANidhi](https://pmsvanidhi.mohua.gov.in/)
- [PM Vishwakarma](https://pmvishwakarma.gov.in/)
- [Pradhan Mantri MUDRA Yojana](https://www.mudra.org.in/)
- [Stand-Up India](https://www.standupmitra.in/)
- [KVIC PMEGP](https://kviconline.gov.in/pmegpeportal/pmegphome/index.jsp)
- [PMAY–Urban](https://pmay-urban.gov.in/)
- [National Social Assistance Programme](https://nsap.nic.in/)

In `docs/source-log.md`, maintain columns: `scheme ID`, `official URL`, `page/PDF title`, `accessed date`, `rule transcribed`, `reviewer`, `notes`. Never cite a blog as the authority for an eligibility rule.

## 18. Privacy, safety, and responsible-use constraints

- Default to **local-only** storage on the demonstration laptop. Do not deploy real user data to a public server for this mini-project.
- Accept only a user's own document or the provided fictional sample. Display a notice before upload.
- Do not collect Aadhaar, PAN, bank-account number, card data, bank login, UPI PIN, OTP, exact address, or exact annual income unless an academic supervisor approves a revised privacy design. None is needed for this MVP.
- Limit PDF size to 5 MB, allow PDFs only, store with random generated names, and delete uploads on request. Do not log extracted text, field values, or document paths to the console in production mode.
- Make “Delete my local data” visible; explain that browser/server backups are outside the prototype's guarantee if you create them manually.
- Use the words **possible match**, **preliminary**, and **verify officially**. Never use “eligible,” “approved,” “best,” or “safe.”
- Link sources and show their review date. Rules may be incomplete or outdated; official authorities decide eligibility.
- Do not send data to an AI/LLM API. This makes the privacy explanation simple and prevents invented financial/legal interpretations.

## 19. Risks and fallback decisions

| Risk | Likely impact | Fallback |
|---|---|---|
| Scanned PDF has no text layer | Parser cannot extract facts | Show manual-entry form; OCR remains optional. |
| KFS layout differs | Incorrect candidate | Show snippet/confidence, never auto-save, require correction. |
| Scheme rules change | Outdated match | Date/version catalogue, recheck sources, show official-only disclaimer. |
| Too little time | Unfinished complexity | Drop OCR, Hindi, charts, and extra schemes before dropping editability/tests. |
| No respondents | Weak primary validation | Ask supervisor for permission to recruit classmates/adults; present limitation honestly. |
| Sensitive demo data | Privacy risk | Use only fictional profile/PDF in recording and viva. |

## 20. Final submission checklist

- [ ] `README.md` explains setup, scope, sample data, sources, and limitations.
- [ ] `BUILD_PLAN.md` is included with milestones and evidence plan.
- [ ] Survey aggregate and usability-test table are included without personal identifiers.
- [ ] All source-log links are checked and dated.
- [ ] At least 18 automated tests pass.
- [ ] Fictional KFS demonstrates extraction, correction, provenance, and EMI impact.
- [ ] All 15 scheme records show source URL, date, rule reasons, and disclaimer.
- [ ] Demo runs without internet except when opening an official-source link.
- [ ] Presentation uses precise language: *decision support*, *possible match*, *user-correctable*, and *not financial/legal advice*.

---

### Recommended build order if time drops below three weeks

1. Budget + correct calculations + definitions.
2. KFS **manual entry** plus editable candidate parser for one text PDF.
3. EMI impact screen.
4. Five schemes (PMJDY, PMSBY, PMJJBY, e-Shram, PM SVANidhi) with transparent rules.
5. Expand to 15 schemes, privacy deletion, tests, survey, and polish.

This priority order preserves the core social value: people can understand their own monthly cash flow and scrutinise loan facts rather than receiving a black-box answer.
