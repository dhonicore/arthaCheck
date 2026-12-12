# ArthaCheck V2 — Hardening Report

**Date:** 2026-12-11
**Branch:** `chore/production-cleanup`
**Base commit:** `7c1139e`
**Work status:** implemented and locally verified; **uncommitted** (no commit, push or deploy was performed)
**Companion plan:** `docs/HARDENING_PLAN.md`

This report records what was verified before changing code, what was implemented, what was
deliberately rejected or deferred, and the evidence produced locally. It is not a deployment
approval.

---

## 1. Method

Every claimed finding was checked against the current source, tests and docs before any edit.
A finding is only actionable when it is **CONFIRMED** or **PARTIALLY CONFIRMED**. Claims the code
already handled are marked **ALREADY FIXED** or **INVALID** and were not "re-fixed".

No live Gemini call, Supabase operation, paid service, destructive database action, commit, push or
deploy was performed. All metrics below are local and reproducible.

---

## 2. Findings: confirmed, rejected, already fixed

### P0 — privacy and data flow

| ID | Finding | Classification | Outcome |
| :--- | :--- | :--- | :--- |
| P0-1 | “Nothing leaves this device” copy contradicted the sanitized-text/redacted-image flow. | **CONFIRMED** | Copy replaced in `DESIGN.md`, `docs/UI_UX_SPEC.md`, `docs/PRODUCT_SPEC.md`, `docs/FACULTY_DEMO.md`, `docs/SECURITY_AUDIT.md`, `docs/FINAL_AUDIT.md`, `docs/DEPLOYMENT.md`, `docs/GEMINI_LIVE_FIX.md`, `docs/README.md`. |
| P0-2 | Scrubbers covered only PAN/Aadhaar/phone/account and a literal `Name:` label. | **CONFIRMED** | Expanded TS/Python category set and contextual matching. |
| P0-3 | Dev-only server PDF path sent unscrubbed `extraction.text` to Gemini. | **CONFIRMED** | Text and spans are scrubbed before any deterministic check or Gemini call; production still rejects raw PDF bytes. |
| P0-4 | `ScrubSummary.performed=True` was unconditional and not proof of redaction. | **CONFIRMED** | `performed` now means at least one category was masked; `residual_categories` and `safe_to_transmit` carry the fail-closed signal. |
| P0-5 | No residual check or fail-closed path; scrubber exception became a 500. | **CONFIRMED** | Fail-closed on exception/residual; browser offers manual entry or a redacted paste. |
| P0-6 | Full sanitized text was sent to Gemini. | **CONFIRMED** | Bounded allowlisted financial/clause excerpt; no excerpt means no AI call. |
| P0-7 | Image redaction is pattern/word based; server cannot verify pixels. | **PARTIALLY CONFIRMED** | Unmapped/residual identifiers refuse the image; server states it cannot verify pixel-level redaction. |
| P0-8 | Docs treated `pii_sent: false` as proof of privacy. | **CONFIRMED** | Docs now state it is a request-body statement, not proof; payload tests added. |
| P0-9 | Logs/storage contain counts/timings only; raw uploads are memory-only. | **ALREADY FIXED** | Verified; no change needed. |
| P0-10 | Browser never sends raw PDF bytes; backend native PDF path is dev-only. | **ALREADY FIXED** | Verified; production rejection preserved. |

### P1 — financial correctness and honest UX

| ID | Finding | Classification | Outcome |
| :--- | :--- | :--- | :--- |
| P1-1 | Save Instead divided the sanctioned principal by EMI. | **CONFIRMED** | Explicit target; UI passes net disbursal as a labelled proxy. |
| P1-2 | FOIR forced to `0.0` at zero income. | **CONFIRMED** | Nullable end-to-end; zero income renders a dash and danger label. |
| P1-3 | Timer-driven/fake progress. | **INVALID** | Scan stages follow real extraction/scrub/audit state; no fake progress added. |
| P1-4 | Misleading shareable-session claims. | **INVALID** | Share card/voice note are local; no shareable check-link claim found. |
| P1-5 | “Production cannot provide bounding-box citations.” | **PARTIALLY CONFIRMED** | Browser PDF.js locates quotes locally; docs corrected and `findClauseBox` whitespace handling tightened. |
| P1-6 | Salary terminology inconsistent; affordability amount undefined. | **CONFIRMED** | “Monthly take-home pay” standardised; affordability amount defined and exposed. |
| P1-7 | APR presented as one figure; RBI Annex B nominal vs compounded yield conflated. | **CONFIRMED** | `true_apr` remains nominal IRR × 12; `effective_annual_yield` added and labelled separately. |
| P1-8 | LLM arithmetic. | **ALREADY FIXED** | Gemini extracts/flags only; Python/TS engines own all authoritative numbers. |

### P2 — financial intelligence

| ID | Finding | Classification | Outcome |
| :--- | :--- | :--- | :--- |
| P2-1 | No stated-vs-computed APR reconciliation. | **CONFIRMED** | 0.25 pp tolerance, fee-aware `cannot_compare`, deterministic check. |
| P2-2 | No flat-rate detection/equivalent reducing-balance rate. | **CONFIRMED** | Arithmetic detection from actual cash flows; equivalent IRR exposed. |
| P2-3 | Insurance double counting. | **ALREADY FIXED** | Entered deductions remain authoritative; itemised insurance is display evidence only. |
| P2-4 | No cash-flow model for advance/deferred/balloon structures. | **CONFIRMED** | Ambiguous wording routed to `insufficient_info`; no silent level-EMI assumption. |
| P2-5 | Hardcoded +15% expense shock. | **CONFIRMED** | Editable displayed buffer (default 15%, UI 0–30%, engine 0–50%). |
| P2-6 | Scheme eligibility ignored income/area conditions. | **PARTIALLY CONFIRMED** | Income band and urban/rural conditions added; still “worth checking”, never eligible. |
| P2-7 | Scheme rate ranges invented. | **ALREADY FIXED** | Comparison uses the loan's disclosed True APR plus published benefits. |
| P2-8 | No Hindi/Kannada/Tamil UI localization. | **CONFIRMED** | Compact selector and translated core financial labels/copy; figures stay in ₹. |

### P3 — regulatory compliance

| ID | Finding | Classification | Outcome |
| :--- | :--- | :--- | :--- |
| P3-1 | Citations lacked registry fields. | **CONFIRMED** | `rule_id`, `source_url`, `effective_date`, `last_verified`, `applicability`, `conditions`, `severity` added in Python and TS. |
| P3-2 | KFS validity always used 3 working days. | **CONFIRMED** | Tenor-dependent: 3 days for tenor ≥ 7 days, 1 day for shorter; unknown tenor → `insufficient_info`. |
| P3-3 | Rule statuses lacked insufficient/not-applicable/outside-scope. | **CONFIRMED** | Status taxonomy extended; missing clauses are `insufficient_info`. |
| P3-4 | Missing KFS could imply compliance. | **CONFIRMED** | Missing clause/KFS is never a pass. |
| P3-5 | Keyword-only penal/pre-payment flags asserted legal conclusions. | **CONFIRMED** | Downgraded to `potential`; applicability conditions stated. |
| P3-6 | RBI citations verified against primary sources. | **VERIFIED** | Sources listed in §8. |

### P4 — reliability/evaluation

| ID | Finding | Classification | Outcome |
| :--- | :--- | :--- | :--- |
| P4-1 | Latency not measured repeatably. | **CONFIRMED** | Benchmark script + generous local test. |
| P4-2 | “Server starting” state not honest. | **CONFIRMED** | Cold-start message after 4 s; bounded timeout preserved. |
| P4-3 | In-process rate limits not shared across instances. | **PARTIALLY CONFIRMED** | Atomicity tested; documented as single-instance; no shared store added without demonstrated need. |
| P4-4 | Gemini self-confidence trusted without deterministic cross-check. | **CONFIRMED** | Principal/EMI/tenure/rate cross-check downgrades conflicts to `verify`. |
| P4-5 | Stale/racing finance responses. | **ALREADY FIXED** | Request-key promotion and in-flight lock verified. |

### P5 — tests

| ID | Finding | Classification | Outcome |
| :--- | :--- | :--- | :--- |
| P5-1 | Privacy tests asserted scrubber output, not outbound payloads. | **PARTIALLY CONFIRMED** | Payload inspection added for text and fail-closed paths. |
| P5-2 | No fail-closed test. | **CONFIRMED** | Added. |
| P5-3 | Deterministic vs live extraction evaluation boundary. | **ALREADY FIXED** | Modes remain separate; no live metrics claimed. |
| P5-4 | No TS request-body PII test. | **CONFIRMED** | `audit-handoff.test.ts` inspects the actual request body. |

---

## 3. Privacy and data-flow guarantees now enforced

1. **Raw PDFs are not uploaded in production.** The browser extracts digital text with PDF.js and
   locates clause quotes locally; production `/api/audit` rejects `pdf_base64`.
2. **Local redaction first.** The browser scrubs known identifier categories and refuses to send
   when text is empty, residual PII remains, or the scrubber throws. Manual entry is always
   available.
3. **Server re-scrubs.** Text and PDF spans are scrubbed again before deterministic checks or any
   Gemini call. A scrub failure or residual category blocks transmission.
4. **Allowlisted transmission.** Gemini receives only a bounded financial/clause excerpt. If no
   allowlisted row exists, no external AI call is made.
5. **Image honesty.** The browser refuses an image when detected PII cannot be mapped to a
   redaction box or residual PII remains. The server states it cannot verify pixel-level redaction.
6. **No overclaim.** Redaction is pattern/context based, not guaranteed anonymisation. The UI and
   docs say so. `pii_sent: false` is not treated as proof.
7. **Storage/logs.** Raw uploads are memory-only; telemetry contains counts/timings/model names;
   `sessionStorage` holds only already-sanitized audit JSON.

---

## 4. Finance before/after

| Case | Before | After |
| :--- | :--- | :--- |
| Save Instead, ₹1,00,000 principal, ₹5,200 deductions, ₹5,000 EMI | `ceil(100000/5000) = 20` months | Target is net disbursal ₹94,800; `ceil(94800/5000) = 19` months, labelled as a proxy |
| FOIR at zero take-home pay | `0.0` (could leak as “0%”) | `null`, danger zone, `Danger Zone (income missing — High EMI Bounce Risk)` |
| RBI KFS Annex B: ₹20,000, 24 × ₹969.73, ₹400 fee | Single “APR” figure | Nominal `true_apr = 17.07%` (monthly IRR × 12) plus `effective_annual_yield = 18.47%` |
| Stated 15%, ₹20,000, 24 × ₹970, no fees | No reconciliation | Computed 15.03%; matches within 0.25 pp |
| Stated 15%, same loan with ₹400 fee | No reconciliation | `cannot_compare` — computed APR includes upfront deductions |
| Flat-rate 15%, ₹20,000, 24 × ₹1,083 | No detection | Flat interest ₹6,000 vs actual ₹5,992; equivalent reducing-balance APR 26.55% |
| Usual-month buffer, ₹24,000 living bills | Hidden 15% = ₹3,600 | Editable: 0% = ₹0, 15% = ₹3,600, 30% = ₹7,200; planned month unchanged |
| PMEGP, ₹1,00,000, 24 months, 23.7% reference | 15% urban only | 15% urban saving ₹791; 25% rural saving ₹1,248 |
| PMAY-U 2.0, annual income above ₹9 lakh | `worth_checking` | `Official conditions to verify` with the published ceiling |

All authoritative arithmetic remains in `backend/app/services/*.py` and the audited TS mirror. Gemini
never computes a result.

---

## 5. Tests and evidence

### Backend
- `pytest -q`: **136 passed**.
- New/updated suites:
  - `tests/test_privacy_hardening.py` — extended identifiers, outbound payload inspection,
    residual/exception fail-closed, dev PDF-path scrubbing, image-note honesty.
  - `tests/test_finance_hardening.py` — RBI Annex B, effective yield, reconciliation tolerance,
    flat-rate detection, nullable FOIR, affordability amount, editable buffer, Save Instead.
  - `tests/test_regulatory_registry.py` — registry fields, tenor-dependent validity, missing-clause
    statuses, potential-only keyword flags, repayment-structure routing.
  - `tests/test_extraction_crosscheck.py` — inconsistent rate/EMI, repayment below principal,
    deductions above principal.
  - `tests/test_latency.py` — local finance/audit latency gate.
  - `tests/test_rate_limit_concurrency.py` — atomic sliding-window and AI-concurrency caps.
- Existing golden vectors updated for nullable FOIR, effective yield and the ₹94,800 Save Instead
  target; both Python and TS suites assert the same file. `backend/scripts/export_golden_results.py`
  re-exports **14/14 PASS**.

### Frontend
- `npm test`: **204 passed across 34 files**.
- `npm run typecheck`: pass (the baseline `LayoutProps` error was fixed by typing layout children
  explicitly).
- `npm run lint`: pass.
- `npm run build`: pass (Next.js production build, 10 routes).
- New/updated suites:
  - `src/lib/audit-handoff.test.ts` — actual request body excludes raw PII, keeps financial figures;
    residual PII never calls the API; empty text rejected.
  - `src/lib/pii-scrubber.test.ts` — extended identifiers, residuals, idempotence, financial no-op.
  - `src/lib/i18n.test.ts` — four languages, core financial labels, accurate EMI/FOIR terms.
  - `src/lib/survival.test.ts` — nullable FOIR, editable buffer, affordability amount.
  - `src/lib/schemes.test.ts` — income/area conditions, no eligibility claims.
  - `src/lib/math.test.ts` — nominal APR vs compounded yield.
  - `src/components/loan-xray/start-panels.test.tsx` — honest cold-start copy.
  - `src/lib/pdf-text.test.ts` — local quote location across spaced/unspaced PDF items.

### Extraction evaluation (offline, synthetic fixtures only)
- Deterministic mode: 18 fixtures, 162 scored fields, field accuracy 1.0, precision 1.0, recall 1.0,
  unsupported values 0, p95 1.1 ms. **Fixture-only; not a model claim.**
- Mocked mode: 18 fixtures, 17 excerpts sent, 1 skipped because no allowlisted content existed;
  harness ceiling 1.0 by construction. **Not a model claim.**
- No live-model evaluation was run; no live accuracy is claimed.

### Visual verification (Playwright, production build)
- Captured `/` and `/budget` at **1440×900** and **390×844**, plus the scenarios disclosure, the
  government-credit card and the Hindi UI. Evidence is local only at
  `/tmp/opencode/hardening-shots/` (not committed).
- No horizontal overflow at either width (`scrollWidth === innerWidth` on every capture).
- Fixed three visual findings from the captures: mobile brand truncation in the header, cramped
  three-column survival cards inside the narrow disclosure column, and a dark-on-dark selected
  scheme pill caused by the shared button hover colour.
- The production build (`npm run build` + `npm run start`) hydrates and the language selector,
  steppers, disclosures and scheme controls work. The dev server used for the first capture had a
  stale Turbopack cache; the production build is the verified artifact.

### Latency (`backend/scripts/benchmark_latency.py`)
- Cold: finance 0.039 ms; audit orchestration without AI 1.26 ms.
- Warm: finance median 0.027 ms / p95 0.03 ms; audit median 0.359 ms / p95 0.408 ms.
- Method: `time.perf_counter`; cold = first call after import; warm = repeated in-process calls.
  These are local deterministic timings, not hosted network latency.

---

## 6. Regulatory sources

- RBI, *Key Facts Statement (KFS) for Loans & Advances*, DOR.STR.REC.13/13.03.00/2024-25,
  15 April 2024 — <https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663>.
  Annex B worked example: <https://rbidocs.rbi.org.in/rdocs/content/pdfs/CIRCULARKFS1504242_B.pdf>.
- RBI, *Digital Lending Directions, 2025*, DOR.STR.REC.19/21.07.001/2025-26, 8 May 2025 —
  <https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12848>.
- RBI, *Fair Lending Practice — Penal Charges in Loan Accounts*, DoR.MCS.REC.28/01.01.001/2023-24,
  18 August 2023 — <https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12527>.
- RBI, *Pre-payment Charges on Loans Directions, 2025*, DoR.MCS.REC.38/01.01.001/2025-26,
  2 July 2025 — <https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878>.

The registry records `effective_date` and `last_verified` for each rule. The app does not invent
universal caps or legal conclusions; a finding is a prompt to verify.

---

## 7. Remaining risks and blockers

1. **Redaction is not guaranteed anonymisation.** Names without a recognisable label, split
   identifiers, unusual addresses and OCR errors can be missed. The UI says so; manual entry remains.
2. **Image pixels cannot be server-verified.** The browser refuses unmapped/residual identifiers, but
   the server cannot prove every pixel was redacted.
3. **Rate limits are per instance.** Atomicity is tested, but horizontal scaling needs a shared
   atomic store. No Redis/paid infrastructure was added without a demonstrated need.
4. **No live Gemini/Supabase verification.** No credentials were used; no live accuracy, latency or
   hosted behavior is claimed.
5. **Scheme facts are dated.** Published facts were checked on 2026-11-25; re-verify official
   sources before production.
6. **Localization is partial by design.** Core financial labels and explanatory copy are translated;
   every string is not. Financial terms stay recognisable and figures stay in ₹.
7. **Ambiguous repayment structures are routed to verification, not modelled.** Step-ups, moratoria,
   variable rates and arbitrary schedules are out of scope.
8. **No commit/push/deploy.** The work is uncommitted on `chore/production-cleanup`; base HEAD is
   `7c1139e`. Commit hashes for this work: **none** (no commits created).

---

## 8. Changed files

- 71 tracked files changed (`git diff --stat`: 2,259 insertions, 452 deletions) plus 15 new files.
- New backend modules/tests: `llm_excerpt.py`, `benchmark_latency.py`, privacy/finance/regulatory/
  extraction/latency/rate-limit test suites.
- New frontend modules/tests: `audit-handoff.ts`, `i18n.tsx`, `language-selector.tsx`, and their
  tests.
- New docs: `HARDENING_PLAN.md`, `HARDENING_REPORT.md`.
- No generated Playwright evidence, `.next` output, local agent state or personal documents are
  tracked. Screenshots remain in `/tmp/opencode/hardening-shots/`.

## 9. Deployment readiness

- Local code quality: backend tests, frontend tests, typecheck and lint pass.
- No production secrets, live API calls, database operations or deployments were used.
- Before deployment: review the diff, commit in logical slices, redeploy Render/Vercel, verify
  dashboard env vars (`GEMINI_API_KEY`, `CORS_ORIGINS`, `TRUSTED_PROXY_CIDRS`, Supabase keys),
  provider quotas/budgets, RLS, and smoke-test the hosted flow.
- The production raw-PDF prohibition and the local-first redaction flow are preserved.
