# ArthaCheck V2 — Hardening plan (verified findings)

**Branch:** `chore/production-cleanup` · **Audit date:** 2026-12-11 · **Status:** implemented and locally verified (see `docs/HARDENING_REPORT.md`)
**Scope:** privacy/security, financial correctness, financial intelligence, compliance, reliability, tests.
**Method:** every claimed finding was checked against the current source, tests and docs. A finding is
only actionable when it is marked **CONFIRMED** or **PARTIALLY CONFIRMED**. Claims that the code already
handles are marked **ALREADY FIXED** or **INVALID** and are not "re-fixed".

This is an implementation plan, not a deployment approval. No deploy, push, destructive database
operation or paid service is part of this work. Commit/push status is recorded by Git.

---

## 0. Baseline (before changes)

| Check | Result |
| :--- | :--- |
| Branch / tree | `chore/production-cleanup`, clean before work |
| Backend tests | `109 passed` |
| Frontend tests | `188 passed` across 32 files |
| Frontend typecheck | **FAILS at baseline**: `src/app/layout.tsx(19,50): Cannot find name 'LayoutProps'` (Next-generated type; not caused by this work) |
| Existing raw-PDF prohibition | Production `/api/audit` rejects `pdf_base64`; the public Next.js flow sends locally extracted text |

---

## 1. Verified findings

Severity is the risk to a borrower if the finding ships unchanged. Classification is the audit result,
not the intended fix.

### P0 — privacy and data flow

| ID | Finding | Evidence | Classification | Severity |
| :--- | :--- | :--- | :--- | :--- |
| P0-1 | Public copy says "Nothing leaves this device" / "Stays on your device" while sanitized text and a redacted image are sent to the backend and Gemini. | `DESIGN.md:67`; `docs/UI_UX_SPEC.md:47,64,69`; `docs/FACULTY_DEMO.md:16,29`; `docs/PRODUCT_SPEC.md` privacy section; `web/src/components/loan-xray/start-panels.tsx`; `privacy-pill.tsx` | **CONFIRMED** | High (trust/misrepresentation) |
| P0-2 | Client and server scrubbers only cover PAN, Aadhaar, phone, account-shaped digits and a `Name:` label. No email, address, date of birth, IFSC, card, passport, voter ID, driving licence, customer/loan ID, or contextual borrower names. | `web/src/lib/pii-scrubber.ts`; `backend/app/services/pii.py` | **CONFIRMED** | High |
| P0-3 | Server audit sends `extraction.text` (unscrubbed) to Gemini when server-side PDF bytes are supplied. Production rejects `pdf_base64`, but the dev/local path is a real leak route. | `backend/app/services/audit.py:765,781`; `backend/app/main.py:122` | **CONFIRMED** (dev/local) | High |
| P0-4 | `ScrubSummary.performed=True` is returned unconditionally, even when no scrub pass found anything or when the scrubber failed. It is not proof that redaction succeeded. | `backend/app/services/audit.py:845-849`; `backend/app/schemas/ingestion.py:176` | **CONFIRMED** | Medium |
| P0-5 | No residual-PII check and no fail-closed path: a scrubber exception becomes a 500, and a partially redacted text can still be sent. There is no local "review / enter manually" fallback when sanitization is unsafe. | `backend/app/services/pii.py`; `backend/app/services/audit.py`; `web/src/components/loan-xray/start-panels.tsx` | **CONFIRMED** | High |
| P0-6 | The full sanitized document text is sent to Gemini, not an allowlisted financial/clause excerpt. Minimisation is weaker than it should be. | `backend/app/services/gemini.py:207-216`; `backend/app/services/audit.py:781` | **CONFIRMED** | Medium |
| P0-7 | Image redaction is pattern/word based. Names not preceded by a literal `Name:` label, split identifiers, addresses and emails can remain visible in the image that is sent. The server cannot verify that image redaction succeeded. | `web/src/lib/image-pii.ts:93-204`; `backend/app/services/audit.py:753-759` | **PARTIALLY CONFIRMED** | High |
| P0-8 | Docs treat `pii_sent: false` as proof of privacy. That flag only states the request body; it does not prove the image or every residual identifier was clean. | `docs/SECURITY_AUDIT.md:100-122`; `docs/FINAL_AUDIT.md` (M9 row) | **CONFIRMED** | Medium |
| P0-9 | Logs/storage: telemetry contains counts/timings/model names only; raw uploads are memory-only; `session_storage` holds already-sanitized audit JSON. | `backend/app/services/telemetry.py`; `backend/app/main.py:157-160`; `web/src/lib/audit-session.ts`; `backend/app/services/data_store.py` | **ALREADY FIXED / VERIFIED** | — |
| P0-10 | The browser never sends raw PDF bytes; it extracts text locally. The backend native PDF path is opt-in/dev-only. | `web/src/lib/pdf-text.ts`; `web/src/components/loan-xray/start-panels.tsx:289-305`; `backend/app/main.py:122` | **ALREADY FIXED** | — |

### P1 — financial correctness and honest UX

| ID | Finding | Evidence | Classification | Severity |
| :--- | :--- | :--- | :--- | :--- |
| P1-1 | Save Instead divides the **sanctioned principal** by EMI. With ₹1,00,000 principal, ₹5,200 deductions and ₹5,000 EMI it shows 20 months; the cash actually received is ₹94,800, so the correct explicit proxy is 19 months. | `web/src/lib/actions.ts:8-13`; `web/src/components/pocket-reality/save-instead-card.tsx`; `web/src/lib/finance-golden.test.ts` | **CONFIRMED** | Medium |
| P1-2 | FOIR is non-nullable and forced to `0.0` at zero income in both engines and schemas, while the UI already renders a dash. The value can leak a false "0%" through adapters, share data, reports or API consumers. | `web/src/lib/survival.ts:45,149-153`; `backend/app/services/survival_math.py:55,82-90`; `backend/app/schemas/finance.py`; `web/src/lib/m8-types.ts` | **CONFIRMED** | High |
| P1-3 | Fake/timer-driven progress | `setTimeout` uses are a 120 ms finance debounce, APR one-shot reveal animation, and KFS-diff debounce; scan stages are driven by real extraction/scrub/audit state. No simulated progress bar found. | **INVALID** | — |
| P1-4 | Misleading shareable-session claims | Share card/voice note are generated locally; there is no shareable check link claim in the UI. Docs call the card "shareable", which is accurate. | **INVALID** | — |
| P1-5 | "Production cannot provide bounding-box PDF citations." | The backend PyMuPDF coordinate path is disabled in production, but the browser holds the raw PDF and PDF.js locates the quote locally (`findClauseBox`). Citations work; the docs misattribute them to server-side PyMuPDF. `findClauseBox` index arithmetic is approximate for multi-item lines. | **PARTIALLY CONFIRMED** | Medium |
| P1-6 | Salary terminology is inconsistent (`salary`, `take-home`, `income`, `effective salary`) and "affordability amount" is not defined. | `web/src/lib/survival.ts`; `web/src/components/pocket-reality/*`; `docs/PRODUCT_SPEC.md`; `docs/UI_UX_SPEC.md` | **CONFIRMED** | Medium |
| P1-7 | APR is documented and displayed as a single figure. RBI KFS Annex B calls it "effective annualized interest rate" but computes monthly IRR × 12; that is nominal annualisation, not compounded yield. No separate effective annual yield is exposed. | `docs/FINANCE_CONTRACT.md:33`; `backend/app/services/loan_math.py:102-104`; `web/src/lib/math.ts:86`; RBI KFS Annex B (primary source, 2024-04-15) | **CONFIRMED** | High |
| P1-8 | LLM arithmetic: Gemini extracts/flags only; all authoritative numbers come from Python services. | `backend/app/services/gemini.py` system instruction; `backend/app/services/finance_service.py`; TS fallback is labelled and parity-tested | **ALREADY FIXED / VERIFIED** | — |

### P2 — financial intelligence

| ID | Finding | Evidence | Classification | Severity |
| :--- | :--- | :--- | :--- | :--- |
| P2-1 | Stated-vs-computed APR reconciliation with a justified tolerance is absent. | `web/src/lib/loan-conditions.ts`; `backend/app/services/audit.py`; no reconciliation function found | **CONFIRMED** | Medium |
| P2-2 | Flat-interest detection / equivalent reducing-balance rate is absent. | `loan_math.py` solves IRR from actual cash flows but does not detect a flat-rate quote pattern | **CONFIRMED** | Medium |
| P2-3 | Insurance treatment: the entered `deductions` total is authoritative; itemised insurance is display evidence and is not added a second time to net disbursal. The audit reconciliation sums processing + GST + insurance + stamp + other once. | `web/src/lib/receipt.ts`; `backend/app/services/loan_math.py::net_disbursal`; `backend/app/services/audit.py::_reconcile_deductions` | **ALREADY FIXED** | — |
| P2-4 | Cash-flow model assumes a level EMI paid at month-end. EMI-in-advance, deferred first payment, balloon/bullet structures are not modelled and are not routed to verification. | `loan_math.py::present_value_factor`; `solve_true_apr`; no structure field in `LoanInput` | **CONFIRMED** | High |
| P2-5 | "Real-world month" adds an unexplained +15% of expenses. It is displayed, but the user cannot change it and the assumption is not an explicit input. | `web/src/lib/survival.ts:7`; `web/src/components/pocket-reality/survival-cards.tsx:171`; `usual-month-hero.tsx:255` | **CONFIRMED** | Medium |
| P2-6 | Scheme eligibility ignores purpose/borrower/conditions partially: it already gates on purpose, new activity and official document, but does not model borrower category, income ceiling or urban/rural conditions. | `web/src/lib/schemes.ts`; `backend/app/services/scheme_math.py` | **PARTIALLY CONFIRMED** | Medium |
| P2-7 | Scheme rate ranges are single misleading rates. | The comparison uses the loan's own disclosed reference APR plus published subsidy rates, labelled illustrative; no scheme-wide lender rate is invented. | **ALREADY FIXED** | — |
| P2-8 | Hindi/Kannada/Tamil UI localization does not exist; only TTS explainer scripts. | `web/src/lib/vernacular.ts`; no i18n catalogue or language selector over UI strings | **CONFIRMED** | Medium |

### P3 — regulatory compliance

| ID | Finding | Evidence | Classification | Severity |
| :--- | :--- | :--- | :--- | :--- |
| P3-1 | Citations have no `rule_id`, `effective_date`, `last_verified`, `applicability`, `conditions`, `severity` registry fields. | `backend/app/services/rbi_citations.py`; `web/src/lib/rbi-citations.ts` | **CONFIRMED** | Medium |
| P3-2 | KFS validity check always uses 3 working days. RBI requires 3 days only for tenor ≥ 7 days; < 7 days requires 1 working day. Tenure is not an input, so the check can falsely "confirm" a violation. | `backend/app/services/regulatory.py:57-74`; RBI KFS para 5 | **CONFIRMED** | High |
| P3-3 | Rule statuses are only `pass` / `potential` / `confirmed`. There is no `insufficient_info`, `not_applicable` or `outside_scope`; "no wording found" defaults to `potential` for every loan. LLM flags are marked `status="potential"` but deterministic flags are marked `confirmed` from a keyword match. | `backend/app/schemas/ingestion.py:167-173`; `regulatory.py:57-112,165-233` | **CONFIRMED** | High |
| P3-4 | A missing KFS is not treated as "insufficient info / outside scope". The audit can imply a lender is compliant because no contradiction was found. | `regulatory.py` defaults; `docs/UI_UX_SPEC.md` risk copy | **CONFIRMED** | High |
| P3-5 | Penal-charge and pre-payment flags assert legal conclusions from keyword matches without borrower-type/purpose applicability. | `regulatory.py:178-215` | **CONFIRMED** | High |
| P3-6 | RBI KFS validity, cooling-off, unstated-charge and APR-disclosure citations verified against the primary pages. | RBI KFS circular 2024-04-15; Digital Lending Directions 2025-05-08; Penal Charges 2023-08-18; Pre-payment Directions 2025-07-02 | **VERIFIED (primary sources)** | — |

### P4 — reliability/evaluation

| ID | Finding | Evidence | Classification | Severity |
| :--- | :--- | :--- | :--- | :--- |
| P4-1 | Latency is not measured in a repeatable local test. | No latency assertion/test; only prose timings in security docs | **CONFIRMED** | Low |
| P4-2 | "Server starting" state is not honest: the frontend shows a generic "Analyzing…" until a 30 s timeout; a Render cold start looks like a hang. | `web/src/lib/api-client.ts:6,95-96`; `start-panels.tsx` status copy | **CONFIRMED** | Medium |
| P4-3 | Rate limits are in-process sliding windows. They are correct for one instance but not shared across Render instances. Existing infra (Supabase) could hold counters, but no demonstrated multi-instance need exists today. | `backend/app/core/rate_limit.py`; `docs/SECURITY_AUDIT.md:162` | **PARTIALLY CONFIRMED** | Medium |
| P4-4 | Gemini self-confidence is trusted when the value is grounded in a quote. There is no deterministic cross-check of EMI vs principal/tenure/rate. | `audit.py::_merge_gemini_fields`; `_grounded_in_quote` | **CONFIRMED** | High |
| P4-5 | Stale/racing finance responses | Finance results are keyed by principal/EMI/tenure/deductions and only promoted while the key matches; audit has an in-flight lock. | **ALREADY FIXED** | — |

### P5 — test coverage

| ID | Finding | Evidence | Classification | Severity |
| :--- | :--- | :--- | :--- | :--- |
| P5-1 | Privacy tests assert scrubber output, not the actual outgoing HTTP payload. | `backend/tests/test_m8_gemini_mock.py:55-88` checks a prompt string; no full payload matrix for email/address/name/account/IFSC/DOB | **PARTIALLY CONFIRMED** | High |
| P5-2 | No fail-closed test (scrubber exception / residual PII must never reach Gemini). | No such test | **CONFIRMED** | High |
| P5-3 | No deterministic-vs-live extraction evaluation boundary beyond the existing offline fixtures. | `backend/tests/test_extraction_eval.py` already separates deterministic, mocked and opt-in live modes; this is the correct boundary. | **ALREADY FIXED / VERIFIED** | — |
| P5-4 | No TS payload test that the audit request body excludes PII. | `web/src/lib/loan-api.test.ts` covers finance payloads only | **CONFIRMED** | Medium |

---

## 2. Implementation order and acceptance criteria

### Phase P0 — privacy (must land first)

1. **Accurate copy.** Replace every "Nothing leaves this device" / "Stays on your device" claim with
   the truthful model: local extraction and redaction; only sanitized text and a locally redacted image
   may be sent; redaction is pattern/context based, not guaranteed anonymization; manual entry always
   available. Update `DESIGN.md`, `docs/UI_UX_SPEC.md`, `docs/PRODUCT_SPEC.md`, `docs/FACULTY_DEMO.md`,
   `docs/SECURITY_AUDIT.md`, `docs/FINAL_AUDIT.md`, `docs/README.md`.
2. **Shared scrubber contract.** TS and Python expose the same category set and masks:
   PAN, Aadhaar, Phone, Email, Account, Name, Address, DOB, IFSC, Card, Passport, Voter ID,
   Driving licence, Customer/loan ID. Label-anchored and contextual matching; financial values are not
   over-masked where a label is clearly a loan figure.
3. **Residual + fail-closed.** A scrub result carries `safe_to_transmit` and `residual_categories`.
   If scrubbing throws or a high-confidence pattern remains, no external call is made. The API returns
   deterministic checks with `ai_status: semantic_unavailable` and a clear note; the browser offers a
   manual-entry / paste-again fallback instead of sending.
4. **Allowlisted transmission.** Gemini receives only (a) a bounded set of financial/clause lines and
   (b) sanitized quotes, not the whole document. If no allowlisted content exists, no AI call.
5. **Server PDF path.** The dev-only `pdf_base64` path scrubs extracted text before any Gemini call.
   Production continues to reject raw PDF bytes. The client never sends them.
6. **Image path.** Local OCR redacts identifier spans; the browser refuses to send an image when
   detected PII cannot be mapped to a redaction box or residual PII remains. The server treats the image
   as untrusted and never claims it verified the pixels.
7. **Tests.** Network-payload inspection for text and image; scrubber exception; residual PII;
   clean-text no-op; idempotence; TS request-body test.

**Acceptance:** no raw PII in any captured outbound body; no external call on unsafe input; copy matches
the actual flow; all existing privacy tests still pass.

### Phase P1 — correctness and honesty

1. **FOIR nullable.** `foir: number | null` / `float | None` end-to-end; null at zero income; UI dash,
   neutral gauge, danger label; share/report code handles null; tests assert null, not 0.
2. **Save Instead target.** Pass the actual `savingsTarget` (default: net disbursal = principal −
   deductions, explicitly labelled as a proxy). ₹94,800 / ₹5,000 = 19 months. The card says which target
   it used and never calls the proxy "cash you have".
3. **APR naming.** Keep `true_apr` as the RBI-KFS nominal annualisation (monthly IRR × 12). Add
   `effective_annual_yield = (1 + r_m)^12 − 1` and label both. Document the RBI Annex B convention and
   the worked 17.07% example.
4. **PDF citations.** Document that production uses local PDF.js quote location, not server PyMuPDF;
   add a source label to the citation panel; tighten `findClauseBox` to match normalized text with
   explicit whitespace handling.
5. **Salary terms.** Standardise on "monthly take-home pay" for the input and define "left after living
   costs and all EMIs" as the affordability amount. Keep FOIR/True APR/Cash in Hand names unchanged.
6. **Remove misleading claims.** `Timer-driven progress` and `shareable session` are marked INVALID in
   this plan; no code change is needed. Do not add new claims.

### Phase P2 — intelligence (implemented subset)

1. Stated-vs-computed APR reconciliation when the cash-flow basis is comparable (no upfront deductions):
   tolerance 0.25 percentage points, labelled "matches / differs / cannot compare because fees are
   included". No legal conclusion.
2. Flat-rate pattern detection: compare total interest implied by `principal × stated rate × tenure/12`
   with actual `EMI × tenure − principal`; if it matches within ₹1 or 0.1%, label "flat-rate pattern —
   ask for the reducing-balance rate" and route to verification.
3. Repayment-structure guard: detect "EMI in advance", "deferred first EMI", "balloon/bullet" wording
   and mark the APR as requiring verification instead of silently assuming level month-end EMIs.
4. Editable real-world buffer: replace the hardcoded 15% assumption with a displayed, editable
   percentage (default 15%) persisted in survival inputs; the three states remain deterministic.
5. Scheme conditions: add borrower-category/income/area conditions to the existing purpose/activity
   gates; keep "worth checking", never "eligible".
6. Localization: add a compact language selector and translated core labels/copy for Hindi, Kannada and
   Tamil; keep financial terms accurate and do not add a new step.

### Phase P3 — compliance registry

1. Add a versioned registry record with `rule_id`, `source_url`, `effective_date`, `last_verified`,
   `applicability`, `conditions`, `severity`, `status_taxonomy`.
2. Extend rule statuses to `pass | potential | confirmed | insufficient_info | not_applicable |
   outside_scope`; map UI tones without inventing a violation.
3. Fix KFS validity to use tenure: ≥ 7 days → 3 working days; < 7 days → 1 working day; unknown tenure
   → `insufficient_info`.
4. Downgrade keyword-only penal/pre-payment findings from `confirmed` to `potential`; add applicability
   conditions (borrower type, loan purpose, floating/fixed, digital vs offline).
5. Make "no KFS / no clause" `insufficient_info` or `outside_scope`, never compliant.

### Phase P4 — reliability/evaluation

1. Add a deterministic local latency test/benchmark (finance compute and audit orchestration with a
   mocked client), record cold/warm numbers in the final report.
2. Add honest slow-server state to the audit UI (after a few seconds: "starting the secure audit
   service…"), keep the bounded timeout, and do not fake completion.
3. Document in-process rate limits as a single-instance guarantee; do not add Redis/paid infra without a
   demonstrated need. If a shared store is added later, it must be atomic.
4. Add deterministic extraction cross-checks: if principal/tenure/stated rate/EMI disagree beyond a
   justified tolerance, downgrade the conflicting fields to `verify` and say why. Never trust Gemini
   confidence alone.

### Phase P5 — tests

1. Preserve all existing tests.
2. Add financial tests: RBI 17.07% example, effective yield, nullable FOIR, Save Instead 19-month case,
   flat-rate/reconciliation boundaries.
3. Add privacy/security tests: payload inspection, fail-closed, residual detection, image refusal.
4. Keep deterministic fixture evaluation separate from live-model evaluation; never fabricate live
   metrics.

---

## 3. Out of scope / deferred (explicit)

- Building a full multi-language translation of every screen in one pass. The compact selector and core
  financial labels land first; remaining strings are tracked.
- Replacing the in-process limiter with a distributed store without a measured multi-instance need.
- Modelling arbitrary amortisation schedules (step-ups, moratoria, variable rates). Ambiguous structures
  are routed to verification instead of guessed.
- Live Gemini/Supabase re-verification. No credentials are used and no live metrics are claimed.

## 4. Evidence to capture

- `git diff --stat` and the changed-file list.
- Backend `pytest -q` and targeted privacy/finance test output.
- Frontend `npm test -- --reporter=dot`, `npm run typecheck`, lint.
- Captured outbound payloads (redacted assertions, not raw PII).
- Before/after ₹1,00,000 / ₹5,000 / 24-month example: Save Instead 20 → 19 months; FOIR missing income
  `0` → `null`; APR nominal vs compounded yield.
- RBI primary-source URLs and the Annex B worked example.
- Latency numbers and the cold/warm method.
- Remaining risks and deployment readiness.


---

## 5. Implementation record (2026-12-11)

All P0–P5 items marked CONFIRMED or PARTIALLY CONFIRMED below were implemented or explicitly
deferred with a reason. The detailed evidence, before/after examples and residual risks are in
`docs/HARDENING_REPORT.md`.

### P0 — privacy
- Expanded client/server scrubbers (PAN, Aadhaar, phone, email, account, IFSC, card, passport,
  voter ID, driving licence, customer/loan ID, name, address/PIN, DOB) with `residual_categories`
  and `safe_to_transmit`.
- Fail-closed browser handoff (`audit-handoff.ts`) for upload and paste; manual entry remains.
- Server re-scrubs text and PDF spans; dev-only PDF path is scrubbed; production still rejects raw
  PDF bytes.
- Gemini receives only a bounded allowlisted financial/clause excerpt; no excerpt means no AI call.
- Image redaction refuses unmapped/residual identifiers; server states it cannot verify pixels.
- Accurate copy replaced “Nothing leaves this device” claims in docs and UI.
- Network-payload and fail-closed tests added.

### P1 — correctness and honesty
- FOIR is `null` at zero take-home pay end-to-end (Python, TS, schemas, adapters, UI, golden vectors).
- Save Instead uses an explicit target; the UI passes net disbursal as a labelled proxy
  (₹94,800 / ₹5,000 = 19 months).
- `true_apr` remains RBI KFS nominal annualisation (monthly IRR × 12); `effective_annual_yield`
  is exposed separately. RBI Annex B 17.07% example is a regression test.
- Local PDF.js citation location is documented and tightened; the PDF is not uploaded.
- Salary terminology standardised to “monthly take-home pay”; affordability amount defined.
- Timer-driven progress and shareable-session claims were checked and marked INVALID; no fake
  progress was added.

### P2 — intelligence
- Stated-vs-computed APR reconciliation with a 0.25 pp tolerance and a fee-aware
  `cannot_compare` status.
- Flat-rate detection with equivalent reducing-balance APR from actual cash flows.
- Repayment-structure guard routes EMI-in-advance, deferred, balloon/bullet and step-up wording to
  verification.
- The usual-month small-spend buffer is editable (default 15%, range 0–30% in the UI; 0–50% in the
  engine) and displayed as an assumption.
- Scheme screening adds annual-income and urban/rural conditions; PMEGP uses 15% urban / 25% rural
  margin money; PMAY applies the ₹9 lakh ceiling; PM SVANidhi flags rural coverage. No eligibility
  claim is made.
- Core financial labels and explanatory copy are localized in English, Hindi, Kannada and Tamil via
  a compact header selector; figures remain in ₹.

### P3 — compliance
- Versioned registry fields (`rule_id`, `source_url`, `effective_date`, `last_verified`,
  `applicability`, `conditions`, `severity`) added to Python and TS citations, including KFS Annex B.
- Rule statuses extended to `pass | potential | confirmed | insufficient_info | not_applicable |
  outside_scope`; missing clauses are `insufficient_info`, never compliance.
- KFS validity is tenor-dependent (3 working days for tenor ≥ 7 days, 1 working day for shorter
  tenors; unknown tenor → `insufficient_info`).
- Keyword-only penal, foreclosure and cooling-off flags are `potential`, with applicability
  conditions in the explanation.
- No universal caps or legal conclusions were invented.

### P4 — reliability
- `backend/scripts/benchmark_latency.py` records cold/warm finance and audit-orchestration timings;
  `backend/tests/test_latency.py` is a generous local gate.
- The audit UI shows an honest cold-start message after 4 seconds; the bounded timeout remains.
- Rate limits remain in-process; atomicity under concurrency is tested. No shared store was added
  because the deployment is single-instance and no multi-instance need was demonstrated.
- Deterministic extraction cross-checks downgrade inconsistent principal/EMI/tenure/rate fields to
  `verify` with a plain-language reason.

### P5 — tests
- Preserved all existing tests.
- Added finance, privacy/security, extraction, regulatory, latency and rate-limit tests.
- Deterministic fixture evaluation and mocked evaluation remain separate from live-model evaluation;
  no live metrics are claimed.

### Current local verification
- Backend: `136 passed` (`pytest -q`).
- Frontend: `204 passed` across 34 files (`npm test`), `npm run typecheck` and `npm run lint` pass.
- Deterministic fixture eval: 18 fixtures, field accuracy 1.0, precision 1.0, recall 1.0,
  unsupported values 0, p95 1.1 ms. This is fixture-only, not a model claim.
- Mocked eval: 18 fixtures, 17 excerpts sent, 1 skipped for no allowlisted content; harness ceiling
  1.0 by construction, not a model claim.
- Latency benchmark: cold finance 0.039 ms, cold audit (no AI) 1.26 ms; warm finance median
  0.027 ms / p95 0.03 ms; warm audit median 0.359 ms / p95 0.408 ms.
- Playwright production-build captures at 1440×900 and 390×844 for `/`, `/budget`, the scenarios
  disclosure, the government-credit card and the Hindi UI: no horizontal overflow; mobile header,
  survival-card stacking and selected-pill contrast fixed. Evidence stays local.
