# Build log — M7 Deterministic Math Engine & Schemas

**Date:** 2026-11-25 · **Branch:** `rebuild/arthacheck-v2` · **Status:** implemented, verified and **committed** (see git log). M8 not started at commit time.

## Scope

Added a pure Python deterministic finance engine, strict Pydantic request/response and extraction schemas, a no-arithmetic FastAPI compute route, shared golden vectors asserted from both Python and TypeScript, Hypothesis property tests, boundary tests, and a cross-screen rendered-value check. M2–M6 features and the warm editorial UI are preserved; no visual redesign work was needed.

## Audit and consolidation before new functions

| Existing engine | Audited behaviour | Decision |
| :--- | :--- | :--- |
| `web/src/lib/math.ts` | Bisection IRR solver, `calculateLoan`, Indian rupee formatting; typed errors, no NaN | Kept unchanged. Mirrored exactly in Python `loan_math.py`. |
| `web/src/lib/receipt.ts` | GST = 18% of processing fee only; entered deductions authoritative; itemisation never gates math | Kept. Python `net_disbursal()` reproduces the same itemisation and GST base. |
| `web/src/lib/survival.ts` | FOIR, 3-state surplus, zero-income safety, savings exclusion, sliders, conditional CIBIL copy | Kept. Mirrored in `survival_math.py`. |
| `web/src/lib/actions.ts` | Save-instead months and salary-free share data | Kept. Mirrored `months_to_save_for_purchase` in Python. |
| `web/src/lib/schemes.ts` | `emiForRate`, four sourced scheme benefits, disclosed reference-rate comparison | Kept. Mirrored in `scheme_math.py`. Fixed one boundary: monthly rates below `1e-12` now use the 0% limit instead of dividing by an underflowed denominator. |
| `web/src/lib/comparison.ts`, `values.ts` | Cost per ₹100, displayed-APR gap, input gating | Kept; covered by existing and new golden tests. |

No second TypeScript arithmetic layer was introduced. All new math lives in `backend/app/services/*.py`; the FastAPI route only validates and delegates.

## Implementation changes

- `backend/app/services/rounding.py` — units, half-up rounding, clamps (see `docs/FINANCE_CONTRACT.md`).
- `backend/app/services/loan_math.py` — itemised net disbursal, IRR/True APR solver, EMI, repayment, cost per ₹100.
- `backend/app/services/survival_math.py` — FOIR zones/labels, 3-state surplus, shock modes, haptic boundary, conditional warning.
- `backend/app/services/scheme_math.py` — four sourced schemes, screening status and EMI delta at a disclosed reference rate.
- `backend/app/schemas/finance.py` — strict Pydantic requests/responses, `ExtractedField[T]` with `high`/`verify`, `ExtractionResponse.math_ready`/`gated_fields`.
- `backend/app/main.py` — `POST /api/finance/compute` (no arithmetic) and `GET /api/finance/extraction-schema`.
- `backend/pyproject.toml`, `backend/uv.lock` — added `hypothesis` as a dev dependency.
- `docs/finance-golden-vectors.json` — 14 shared vectors exported from the audited TS engines.
- `docs/FINANCE_CONTRACT.md` — units, rounding, validation and formula contract.
- `backend/scripts/export_golden_results.py` → `docs/M7_GOLDEN_VECTORS.md`, `backend/artifacts/golden-vector-results.json` — expected vs actual for all 14 vectors.
- `web/src/lib/finance-golden.test.ts` — asserts the same vectors against the UI engines.
- `web/scripts/verify-m7-consistency.mjs` → `web/artifacts/m7/cross-screen-consistency.json` — rendered Screen 1/Screen 2/M6 values for one loan.

## Test suites and results

| Suite | Tests | Result |
| :--- | ---: | :--- |
| `backend/tests/test_finance_golden_vectors.py` | 15 | PASS — all 14 vectors plus conditional-warning assertion |
| `backend/tests/test_property_finance.py` | 8 | PASS — 120/80/150/100/60/200-example Hypothesis properties |
| `backend/tests/test_finance_boundaries.py` | 7 | PASS — zero, invalid, extreme, convergence, fee>cash, slider extremes, determinism |
| `backend/tests/test_schemas_and_api.py` | 4 | PASS — confidence gating, strict validation, API/service parity, published schema |
| `backend/tests/test_health.py` | 2 | PASS |
| `web` Vitest (13 files) | 83 | PASS — includes 7 new shared-golden-vector tests |

Property invariants covered: loan result identities, APR monotonic in deductions, EMI monotonic in rate, survival ordering `planned ≥ real ≥ shock`, savings-exclusion delta, slider clamps, ceiling division for save-instead, non-negative scheme savings with disclosure, JavaScript-equivalent rounding, net disbursal bounds.

## Golden vectors — expected vs actual

`docs/finance-golden-vectors.json` is the input; `backend/.venv/bin/python scripts/export_golden_results.py` produced **14/14 PASS**. Full table: `docs/M7_GOLDEN_VECTORS.md`; machine-readable results: `backend/artifacts/golden-vector-results.json`.

Highlights (expected → actual):

| Vector | Expected | Actual |
| :--- | :--- | :--- |
| Net disbursal (itemised) | GST 540, total 5,740, cash 94,260 | 540 / 5,740 / 94,260 |
| APR sample (1L, ₹5k × 24, ₹5,200 deductions) | 23.74240360222757 → 23.7% | 23.74240360222757 → 23.7% |
| APR zero interest | 0 | 0.0 |
| APR fee-heavy | 64.27038861438632 | 64.27038861438632 |
| EMI vectors | 4,707 / 791 / 4,481 | 4,707 / 791 / 4,481 |
| FOIR boundaries | 39.9 safe, 40 caution, 50 caution, 50.1 danger | identical |
| Survival golden | 4,000 / 400 / −4,600, leakage 3,600 | identical |
| Stress −20% + ₹15k | 32,000 / −15,000 / −18,600 / −23,600 | identical |
| Save-instead | 16 months | 16 months |
| Scheme deltas (business / vending / home) | 0 / 791 / 52 / 197 | identical |

## Cross-screen consistency

`node scripts/verify-m7-consistency.mjs` at 1440px: **10/10 PASS** (`web/artifacts/m7/cross-screen-consistency.json`).

- Screen 1 manual entry: True APR `23.7%`, cash in hand `₹94,800`, payback `₹1,20,000`.
- Screen 2 with the same context and savings included: `Safe Zone (20% of salary)`, `₹4,000 left`, `₹400 left`, `-₹4,600 (Shortfall)`.
- M6 modules with the same figures: PMEGP `₹791/mo`; share card `₹94,800` cash in hand and `₹25,200` total interest.

No new UI view was added in M7, so M6's 1440px/390px screenshots remain valid; the only TS change (`1e-12` EMI guard) has no visual output.

## Acceptance criteria

| AC | Result | Evidence / qualification |
| :--- | :--- | :--- |
| **AC-M7.1** Net disbursal itemised | **PASS** | `net_disbursal()` returns processing fee, GST (18% of fee only), insurance, stamp, other, total and cash. Golden vector `net-disbursal-itemised` 540 / 5,740 / 94,260 matches TS exactly. |
| **AC-M7.2** IRR/True APR solver + golden vectors + edge cases | **PASS** | Four APR golden vectors incl. zero fee, zero interest, fee-heavy; typed errors for invalid/non-convergent inputs; bisection tolerance `1e-9 × max(1, netCash)`, 200 iterations; extreme 10^12 principal converges. |
| **AC-M7.3** No LLM/prompt/UI arithmetic; all figures from services | **PARTIAL** | No LLM, prompt, database trigger or React component performs arithmetic; the FastAPI route only delegates to pure services. **Qualification:** the pre-existing browser-side `web/src/lib/*.ts` engines still compute the figures shown in Screens 1–3 (they are pure deterministic modules, not UI components). Python parity is proven by 14 shared vectors and 10 rendered cross-screen checks. To make this literal, screens must call `/api/finance/compute` when a backend deployment is configured; until then the TS mirror is the offline engine. No new TS arithmetic was added. |
| **AC-M7.4** Pydantic schema + `high`/`verify` confidence | **PASS** | Strict models (`extra="forbid"`, no coercion, bounded ranges), `ExtractedField[T]` with per-field confidence/provenance, `requires_confirmation`, `math_ready`, `gated_fields`; `GET /api/finance/extraction-schema` publishes the enum and computed flags. |
| **AC-M7.5** pytest covers five formulas + boundaries | **PASS** | 36 pytest tests across 5 files: all five formulas, 14 golden vectors, 8 Hypothesis properties, zero/invalid/extreme/convergence/fee>cash/slider boundaries, determinism. |

## Verification gates

- `npm run typecheck` — PASS.
- `npm run lint` — PASS (0 errors, 0 warnings after cleanup).
- `npm test` — PASS (83/83 across 13 files).
- `npm run build` — PASS (`/budget` still Partial Prerender).
- `backend/.venv/bin/python -m pytest -q` — PASS (36/36).
- `backend/.venv/bin/python scripts/export_golden_results.py` — PASS (14/14 vectors).
- `node scripts/verify-m7-consistency.mjs` — PASS (10/10 rendered checks).

## Outstanding AC-M7.3 frontend/backend integration dependency

- **What remains:** the browser still computes displayed figures with the audited TypeScript mirror because no backend base URL/deployment is configured. `POST /api/finance/compute` exists and is tested, but Screen 1/2/3 do not yet call it.
- **Resolution requirements:** (1) expose the FastAPI service at a URL available to Next.js and set `NEXT_PUBLIC_API_BASE_URL`; (2) route the loan, survival and scheme figures shown on every screen through `/api/finance/compute`; (3) keep the TS engine only as an explicitly documented offline fallback, never as the authoritative source when the backend is reachable; (4) handle timeouts/failures with an honest error state rather than silently substituting different numbers.
- **Dependency owner:** M8 ingestion/orchestration work, which introduces the server-side API client and merged audit response. Parity is already proven by 14 shared golden vectors and 10 cross-screen checks, so this is an integration task, not a math task.

## Blockers and remaining dependencies

1. **AC-M7.3 partial** — see the integration dependency above; it is the only outstanding M7 AC.
2. Hypothesis and the FastAPI TestClient are dev-only dependencies added to `backend/pyproject.toml`/`uv.lock`; no production code imports them.
3. M7 was committed only after the verification above; M8 (ingestion, PII and AI guardrails) was not started at that commit.
