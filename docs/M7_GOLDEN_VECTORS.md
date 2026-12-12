# M7 Golden vectors — expected vs actual

Source: `docs/finance-golden-vectors.json` (exported from the audited TypeScript engines).
Actual: deterministic Python services in `backend/app/services/`.

| Vector | Expected | Actual | Result |
| :--- | :--- | :--- | :--- |
| `net-disbursal-itemised` | `{"gst": 540, "netCash": 94260, "specified": 5740}` | `{"gst": 540, "netCash": 94260, "specified": 5740}` | PASS |
| `apr-sample` | `{"apr": 23.74240360222757, "apr1d": 23.7, "costPerHundred": 26.582278481012654, "eay": 26.504261187645707, "netCash": 94800, "totalInterestAndFees"…` | `{"apr": 23.74240360222757, "apr1d": 23.7, "costPerHundred": 26.582278481, "eay": 26.504261187645707, "netCash": 94800, "totalInterestAndFees": 2520…` | PASS |
| `apr-zero-fee` | `{"apr": 18.15701276063919, "eay": 19.746901350001078}` | `{"apr": 18.15701276063919, "eay": 19.746901350001078}` | PASS |
| `apr-zero-interest` | `{"apr": 0, "eay": 0.0}` | `{"apr": 0.0, "eay": 0.0}` | PASS |
| `apr-fee-heavy` | `{"apr": 64.27038861438632, "eay": 87.02714357982542}` | `{"apr": 64.27038861438632, "eay": 87.02714357982542}` | PASS |
| `emi-for-rate` | `[4707, 791, 4481]` | `[4707, 791, 4481]` | PASS |
| `foir-boundaries` | `[{"foir": 39.900000000000006, "label": "Safe Zone (39.9% of take-home pay)", "zone": "safe"}, {"foir": 40, "label": "Tight Buffer (40% of take-home…` | `[{"foir": 39.900000000000006, "label": "Safe Zone (39.9% of take-home pay)", "zone": "safe"}, {"foir": 40.0, "label": "Tight Buffer (40% of take-ho…` | PASS |
| `survival-golden` | `{"foir": 20, "plannedSurplus": 4000, "realWorldSurplus": 400, "shockSurplus": -4600, "upiLeakage": 3600}` | `{"foir": 20.0, "plannedSurplus": 4000, "realWorldSurplus": 400, "shockSurplus": -4600, "upiLeakage": 3600}` | PASS |
| `survival-savings-excluded` | `{"plannedSurplus": 8000, "realWorldSurplus": 4400, "shockSurplus": -600}` | `{"plannedSurplus": 8000, "realWorldSurplus": 4400, "shockSurplus": -600}` | PASS |
| `survival-pay-drop` | `{"shockBuffer": 4000, "shockSurplus": -3600}` | `{"shockBuffer": 4000, "shockSurplus": -3600}` | PASS |
| `stress-extremes` | `{"effectiveSalary": 32000, "plannedSurplus": -15000, "realWorldSurplus": -18600, "shockSurplus": -23600}` | `{"effectiveSalary": 32000, "plannedSurplus": -15000, "realWorldSurplus": -18600, "shockSurplus": -23600}` | PASS |
| `zero-income` | `{"foir": null, "incomeMissing": true, "label": "Danger Zone (income missing — High EMI Bounce Risk)", "zone": "danger"}` | `{"foir": null, "incomeMissing": true, "label": "Danger Zone (income missing — High EMI Bounce Risk)", "zone": "danger"}` | PASS |
| `save-instead` | `{"boundaryAt100000": 20, "months": 19, "target": 94800}` | `{"boundaryAt100000": 20, "months": 19, "target": 94800}` | PASS |
| `scheme-comparison` | `{"business": [{"id": "pm_mudra", "saving": 0, "status": "worth_checking"}, {"id": "pmegp", "saving": 791, "status": "worth_checking"}, {"id": "pm_s…` | `{"business": [{"id": "pm_mudra", "saving": 0, "status": "worth_checking"}, {"id": "pmegp", "saving": 791, "status": "worth_checking"}, {"id": "pm_s…` | PASS |
