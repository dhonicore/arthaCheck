# ArthaCheck V2 — Financial Contract (M7)

**Authority:** `docs/PRODUCT_SPEC.md` §5 and `docs/history/BUILD_PLAN_V2.md` AC-M7.1–M7.5. This is an implementation contract, not a new product spec.

## Units

| Quantity | Unit | Representation |
| :--- | :--- | :--- |
| Principal, EMI, deductions, fees, surplus | whole Indian rupees | integer (no paise) |
| Tenure | whole months | integer |
| Interest rate / APR / FOIR / slider change | percent per annum or percent | float (`23.7` = 23.7% p.a.) |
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
- Unknown required data renders `—`, never a green/coloured zero. Zero income makes FOIR undefined: internal `foir = 0`, danger zone, label `Danger Zone (income missing — High EMI Bounce Risk)` and an unfilled gauge.
- Annuity rates below `1e-12` monthly are treated as the 0% limit (`principal / tenure`) to avoid an underflowed zero denominator.

## Formulas (canonical Python services, mirrored by audited TS engines)

1. `Net Disbursal = P − (F_proc + GST18%(F_proc) + I_bundled + Stamp + C_other)` — `backend/app/services/loan_math.py::net_disbursal`.
2. `True APR`: solve `NetDisbursal = Σ EMI / (1 + r_m)^t` by bisection, `APR = r_m × 12 × 100` — `solve_true_apr`.
3. `FOIR = (existing EMI + new EMI) / effective salary × 100`; zones `<40` safe, `40–50` caution, `>50` danger — `backend/app/services/survival_math.py`.
4. `S_planned = Salary − (Expenses + EMIs + Savings)`, `S_real = S_planned − 15% × Expenses`, `S_shock = S_real − ShockBuffer` — `calculate_survival`. Savings are excluded by default and never enter EMIs or FOIR.
5. Save-instead months `= ceil(principal / EMI)` for `principal < ₹1,00,000` — `months_to_save_for_purchase`.
6. Scheme EMI delta: `EMI(principal, referenceRate) − EMI(principal, referenceRate − publishedSubsidy)` or `EMI(principal × (1 − subsidyShare), referenceRate)` — `backend/app/services/scheme_math.py`. The reference rate is the loan's own True APR, always disclosed; no scheme-wide rate is invented.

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
