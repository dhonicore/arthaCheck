# ArthaCheck V2 — Financial Contract (M7)

**Authority:** `docs/PRODUCT_SPEC.md` §5 and `docs/history/BUILD_PLAN_V2.md` AC-M7.1–M7.5. This is an implementation contract, not a new product spec.

## Units

| Quantity | Unit | Representation |
| :--- | :--- | :--- |
| Principal, EMI, deductions, fees, surplus | whole Indian rupees | integer (no paise) |
| Tenure | whole months | integer |
| True APR / effective annual yield / FOIR / slider change | percent per annum or percent | float (`23.7` = 23.7% p.a.) |
| Shock mode | enum | `emergency_5000` or `pay_drop_10` |
| Extraction confidence | enum | `high` or `verify` |

Known boundary: a KFS may quote EMI with paise (e.g. ₹4,848.66). Field review preserves
the exact figure for confirmation, but the Python engine stays whole-rupee: the client
rounds half-up at the `/finance/compute` boundary (₹4,849) so golden vectors remain valid.
The resulting APR (19.0581%) differs slightly from the exact-paise local solve (19.0509%);
both read ≈19.05% at one decimal. Measured on the external Axis Bank KFS fixture; recorded in the consolidated
audit (`docs/FINAL_AUDIT.md`; per-milestone build logs remain in Git history).

## Rounding

- Rupee outputs use **half-up** rounding to the nearest integer (`Math.floor(x + 0.5)` in TS, `math.floor(x + 0.5)` in Python). Signed values round half toward +∞, matching JavaScript `Math.round`.
- Displayed percentages use **half-up to one decimal** (`Decimal(..., ROUND_HALF_UP)`); a trailing `.0` is omitted.
- APR is solved at full internal precision; only the displayed value is rounded to one decimal. The KFS Diff headline subtracts the two displayed one-decimal APRs so `23.7%` vs `27.4%` reads `3.7 points`.
- Unknown required data renders `—`, never a green/coloured zero. Zero income makes FOIR undefined: internal `foir = null`, danger zone, label `Danger Zone (income missing — High EMI Bounce Risk)` and an unfilled gauge. `0` is never used as a placeholder.
- Annuity rates below `1e-12` monthly are treated as the 0% limit (`principal / tenure`) to avoid an underflowed zero denominator.

## Formulas (canonical Python services, mirrored by audited TS engines)

1. `Net Disbursal = P − (F_proc + GST18%(F_proc) + I_bundled + Stamp + C_other)` — `backend/app/services/loan_math.py::net_disbursal`.
2. `True APR`: solve `NetDisbursal = Σ EMI / (1 + r_m)^t` by bisection, `APR = r_m × 12 × 100` — `solve_true_apr`. This is the RBI KFS Annex B convention: the primary source calls the result an "effective annualized interest rate" but its worked example annualises the monthly IRR by multiplying by 12. The app labels it as a nominal annualisation, never as a compounded yield.
3. `Effective annual yield = ((1 + r_m)^12 − 1) × 100` — `effective_annual_yield`. Shown alongside True APR so the two conventions are not conflated.
4. `FOIR = (existing EMI + new EMI) / net monthly take-home pay × 100`; zones `<40` safe, `40–50` caution, `>50` danger; null at zero take-home pay — `backend/app/services/survival_math.py`. The UI may use "take-home pay" but never renames FOIR itself.
5. `Affordability amount = Take-home pay − (Expenses + all EMIs)`. `S_planned = Affordability amount − SavingsApplied − UnexpectedExpense`, `S_real = S_planned − buffer% × Expenses`, `S_shock = S_real − ShockBuffer` — `calculate_survival`. The buffer is an editable displayed assumption (default 15%, range 0–50%); it is never a hidden constant. Savings are excluded by default and never enter EMIs or FOIR.
6. Save-instead months `= ceil(savingsTarget / monthlySaving)` for an explicit target below ₹1,00,000. The UI passes net disbursal (`principal − deductions`) as a labelled proxy, never as cash in hand — `months_to_save`.
7. Scheme EMI delta: `EMI(principal, referenceRate) − EMI(principal, referenceRate − publishedSubsidy)` or `EMI(principal × (1 − subsidyShare), referenceRate)` — `backend/app/services/scheme_math.py`. The reference rate is the loan's own True APR, always disclosed; no scheme-wide rate is invented. PMEGP uses the published 15% urban / 25% rural general-category margin money; PMAY-U 2.0 applies the published ₹9 lakh household-income ceiling; PM SVANidhi flags rural locations for urban-local-body verification. These are screening conditions, never eligibility decisions.
8. Stated-vs-computed APR reconciliation: compare the disclosed rate with `solve_true_apr` only when `deductions = 0` (same cash-flow basis). Tolerance is **0.25 percentage points**, wide enough for one-decimal KFS rounding and whole-rupee EMI rounding, narrow enough to expose a flat-rate quote. With upfront deductions the status is `cannot_compare`, not a mismatch — `reconcile_stated_apr`.
9. Flat-rate detection: `flatInterest = principal × statedRate × tenure/12`; `actualInterest = EMI × tenure − principal`. A match within `max(₹1, 0.1% of interest, ₹1 per month)` is labelled a flat-rate pattern and the equivalent reducing-balance APR is the IRR of the actual cash flows — `detect_flat_rate`. Detection is arithmetic, not a legal finding.
10. Repayment-structure guard: wording such as EMI-in-advance, deferred first EMI, moratorium, balloon/bullet or step-up is routed to `insufficient_info`; the APR is not silently assumed to be a level month-end schedule.

## Evidence statuses

Deterministic rule checks return one of `pass`, `potential`, `confirmed`, `insufficient_info`, `not_applicable` or `outside_scope`. A missing clause is `insufficient_info`, never `pass`. Keyword-only penal, foreclosure and cooling-off matches are `potential` until borrower type, loan purpose, rate type and lender layer are verified. The versioned registry in `backend/app/services/rbi_citations.py` carries `rule_id`, `source_url`, `effective_date`, `last_verified`, `applicability`, `conditions` and `severity`; the TypeScript mirror is `web/src/lib/rbi-citations.ts`.

## Input validation

- Pydantic schemas use `extra="forbid"` and `strict=True`: numbers are not coerced from strings, booleans are not accepted as integers, NaN/infinity are rejected, and slider/loan ranges are bounded.
- Money fields are non-negative integers; principal, EMI and tenure must be positive for a loan calculation; deductions must be less than principal.
- `ExtractedField[T]` carries `value`, `confidence` (`high`/`verify`) and `source_field`. Missing values must be `verify`; `verify` fields expose `requires_confirmation = true` and gate `ExtractionResponse.math_ready`.
- Service functions additionally return typed error codes rather than raising for invalid arithmetic inputs, so the UI can render `—` and an inline error.

## Cross-language parity

`docs/finance-golden-vectors.json` is the single shared vector set. It was exported from the audited pre-M7 TypeScript engines and is asserted by both:

- `web/src/lib/finance-golden.test.ts` (TS engines used by Screens 1–3),
- `backend/tests/test_finance_golden_vectors.py` (Python services).

`web/scripts/verify-m7-consistency.mjs` additionally compares rendered values on Screen 1 and Screen 2 for the same inputs. All 14 vectors and all 10 rendered checks pass.

## Regulatory source for APR

- RBI, *Key Facts Statement (KFS) for Loans & Advances*, DOR.STR.REC.13/13.03.00/2024-25, 15 April 2024, Annex B — <https://rbidocs.rbi.org.in/rdocs/content/pdfs/CIRCULARKFS1504242_B.pdf>.
- Annex B's worked example (₹20,000 sanctioned, 24 monthly instalments of ₹969.73, ₹400 fees, ₹19,600 net disbursed) computes 17.07% as monthly IRR × 12. The app reproduces 17.07% for that unrounded cash flow and also exposes the compounded effective annual yield (≈18.47%).
- `true_apr` remains the nominal convention for KFS comparability. `effective_annual_yield` is additional context, not a replacement.
