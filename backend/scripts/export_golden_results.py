"""Export expected vs actual results for every shared M7 golden vector.

Run: .venv/bin/python scripts/export_golden_results.py
Writes backend/artifacts/golden-vector-results.json and docs/M7_GOLDEN_VECTORS.md.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.loan_math import DeductionBreakdown, calculate_loan, emi_for_rate, net_disbursal
from app.services.scheme_math import SchemeComparisonInput, compare_schemes
from app.services.survival_math import SurvivalInputs, calculate_survival, months_to_save

ROOT = Path(__file__).resolve().parents[2]
VECTORS = json.loads((ROOT / "docs" / "finance-golden-vectors.json").read_text(encoding="utf-8"))

SURVIVAL_KEYS = {
    "existingEmis": "existing_emis",
    "newEmi": "new_emi",
    "plannedSavings": "planned_savings",
    "includePlannedSavings": "include_planned_savings",
    "incomeChangePercent": "income_change_percent",
    "unexpectedExpense": "unexpected_expense",
    "shockMode": "shock_mode",
    "effectiveSalary": "effective_salary",
    "plannedSurplus": "planned_surplus",
    "realWorldSurplus": "real_world_surplus",
    "shockSurplus": "shock_surplus",
    "upiLeakage": "upi_leakage",
    "incomeMissing": "income_missing",
    "shockBuffer": "shock_buffer",
    "zone": "foir_zone",
    "label": "foir_status_label",
}


def snake(payload: dict) -> dict:
    return {SURVIVAL_KEYS.get(key, key): value for key, value in payload.items()}


def survival_for(overrides: dict) -> object:
    base = dict(
        salary=40_000,
        expenses=24_000,
        existing_emis=3_000,
        new_emi=5_000,
        planned_savings=4_000,
        include_planned_savings=False,
        income_change_percent=0,
        unexpected_expense=0,
        shock_mode="emergency_5000",
    )
    base.update(snake(overrides))
    return calculate_survival(SurvivalInputs(**base))  # type: ignore[arg-type]


def matches(expected: object, actual: object) -> bool:
    if isinstance(expected, float) or isinstance(actual, float):
        return abs(float(expected) - float(actual)) < 1e-7
    return expected == actual


def actual_for(vector: dict) -> dict:
    vector_id = vector["id"]
    inputs, expected = vector["inputs"], vector["expected"]
    if vector_id == "net-disbursal-itemised":
        breakdown = DeductionBreakdown(
            processing_fee=inputs["breakdown"]["processingFee"],
            bundled_insurance=inputs["breakdown"]["bundledInsurance"],
            stamp_duty=inputs["breakdown"]["stampDuty"],
            other=inputs["breakdown"]["other"],
        )
        result = net_disbursal(inputs["principal"], breakdown)
        return {"gst": result.gst, "specified": result.total_deductions, "netCash": result.net_cash}
    if vector_id in {"apr-sample", "apr-zero-fee", "apr-zero-interest", "apr-fee-heavy"}:
        loan = calculate_loan(inputs["principal"], inputs["emi"], inputs["tenure"], inputs["deductions"])
        actual = {"apr": loan.true_apr, "eay": loan.effective_annual_yield}
        if vector_id == "apr-sample":
            actual.update(
                {
                    "apr1d": round(loan.true_apr or 0, 1),
                    "netCash": loan.net_cash,
                    "totalPayback": loan.total_payback,
                    "totalInterestAndFees": loan.total_interest_and_fees,
                    "costPerHundred": round((loan.total_interest_and_fees / loan.net_cash) * 100, 9),
                }
            )
        return actual
    if vector_id == "emi-for-rate":
        return [emi_for_rate(i["principal"], i["annualPercent"], i["months"]) for i in inputs]  # type: ignore[return-value]
    if vector_id == "foir-boundaries":
        return [
            {
                "foir": survival_for(i).foir,  # type: ignore[attr-defined]
                "zone": survival_for(i).foir_zone,  # type: ignore[attr-defined]
                "label": survival_for(i).foir_status_label,  # type: ignore[attr-defined]
            }
            for i in inputs
        ]  # type: ignore[return-value]
    if vector_id in {"survival-golden", "survival-savings-excluded", "survival-pay-drop", "stress-extremes", "zero-income"}:
        result = survival_for(inputs)
        reverse = {value: key for key, value in SURVIVAL_KEYS.items()}
        return {
            reverse.get(key, key): getattr(result, key)
            for key in snake(expected)
        }
    if vector_id == "save-instead":
        target = inputs["principal"] - inputs["deductions"]
        return {
            "target": target,
            "months": months_to_save(target, inputs["emi"]),
            "boundaryAt100000": months_to_save(100_000, inputs["emi"]),
        }
    if vector_id == "scheme-comparison":
        output: dict = {}
        for purpose in ("business", "vending", "home"):
            rows = compare_schemes(
                SchemeComparisonInput(
                    principal=inputs["principal"],
                    tenure=inputs["tenure"],
                    apr=inputs["apr"],
                    purpose=purpose,  # type: ignore[arg-type]
                    new_activity="yes",
                    has_official_document="yes",
                    annual_income=inputs.get("annualIncome"),
                    area=inputs.get("area", "not_sure"),
                )
            )
            output[purpose] = [
                {"id": row.scheme_id, "status": row.status, "saving": row.monthly_saving} for row in rows
            ]
        return output
    raise AssertionError(f"Unhandled vector {vector_id}")


def compare_block(expected: object, actual: object) -> bool:
    if isinstance(expected, dict) and isinstance(actual, dict):
        return all(key in actual and compare_block(value, actual[key]) for key, value in expected.items())
    if isinstance(expected, list) and isinstance(actual, list):
        return len(expected) == len(actual) and all(
            compare_block(e, a) for e, a in zip(expected, actual)
        )
    return matches(expected, actual)


def short(value: object) -> str:
    text = json.dumps(value, ensure_ascii=False, sort_keys=True)
    return text if len(text) <= 150 else f"{text[:147]}…"


def main() -> None:
    rows = []
    for vector in VECTORS["vectors"]:
        expected = vector["expected"]
        actual = actual_for(vector)
        rows.append(
            {
                "id": vector["id"],
                "expected": expected,
                "actual": actual,
                "pass": compare_block(expected, actual),
            }
        )

    artifact = ROOT / "backend" / "artifacts" / "golden-vector-results.json"
    artifact.parent.mkdir(parents=True, exist_ok=True)
    artifact.write_text(json.dumps({"rows": rows}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    lines = [
        "# M7 Golden vectors — expected vs actual",
        "",
        "Source: `docs/finance-golden-vectors.json` (exported from the audited TypeScript engines).",
        "Actual: deterministic Python services in `backend/app/services/`.",
        "",
        "| Vector | Expected | Actual | Result |",
        "| :--- | :--- | :--- | :--- |",
    ]
    for row in rows:
        lines.append(
            f"| `{row['id']}` | `{short(row['expected'])}` | `{short(row['actual'])}` | "
            f"{'PASS' if row['pass'] else 'FAIL'} |"
        )
    lines.append("")
    (ROOT / "docs" / "M7_GOLDEN_VECTORS.md").write_text("\n".join(lines), encoding="utf-8")
    failed = [row["id"] for row in rows if not row["pass"]]
    print(f"{len(rows) - len(failed)}/{len(rows)} golden vectors PASS")
    if failed:
        print("FAILED:", ", ".join(failed))
        raise SystemExit(1)


if __name__ == "__main__":
    main()
