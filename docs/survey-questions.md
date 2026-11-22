# ArthaCheck — anonymous survey (validation kit, part 1)

Source: `BUILD_PLAN.md` §3.2. Adults 18+ who help make household money decisions.
5–7 minutes. Run on paper or as a Google Form. Target: 12–20 valid responses across varied roles.

**Do not collect:** name, phone, email, Aadhaar, PAN, account numbers, bank balances, or documents.
In Google Forms, turn off “Collect email addresses” and do not ask for a name.

## Step 1 — Consent (read aloud or show before any question)

> This 5–7 minute voluntary student-project survey asks about general money-management
> experiences. Do not share account numbers, Aadhaar/PAN, exact balances, or documents.
> Answers are anonymous and used only in aggregated form. You may skip any question.

Stop here if the person is under 18 or does not agree; record `consent_given = no` and no answers.

## Step 2 — Questions

The ten questions below are the plan's §3.2 items, kept unchanged so the pre-set thresholds still
apply. Each code matches a column in `docs/evaluation-template.csv`.

| Code | Question | Answer options | CSV column |
|---|---|---|---|
| S0 | I am 18 or older, I have read the consent text, and I agree to answer. | Yes / No | `consent_given` |
| Q1 | Which role best describes you? | Student / salaried / self-employed / informal worker / homemaker / retired / other | `role` |
| Q2 | Do you or your household write down a monthly budget? | Always / sometimes / never | `budget_habit` |
| Q3 | How confident are you that you can work out how much money is left after expenses and an EMI? | 1 (not at all) – 5 (very confident) | `confidence_1_5` |
| Q4 | Have you seen a loan KFS, sanction letter, or loan summary? | Yes / no / unsure | `seen_kfs` |
| Q5 | If yes to Q4, which terms are hard to understand? Tick all that apply. | APR / EMI / processing fee / tenure / penal charge / other (write `;` between codes) | `hard_terms` |
| Q6 | Have you ever looked for a government financial or welfare scheme? | Yes / no | `looked_for_scheme` |
| Q7 | If yes to Q6, what was difficult? Tick all that apply. | discovery (finding the right scheme) / eligibility (knowing if you qualify) / documents / application / other | `scheme_difficulty` |
| Q8 | Would an app that shows “why this may match” and links to official sources be useful? | 1 (not useful) – 5 (very useful) | `tool_rating_1_5` |
| Q9 | Which feature would you try first? | budget / kfs_review / emi_impact / scheme_checker / definitions | `first_feature` |
| Q10 | What must the app never do with your data? (optional) | Free text, no personal details | `data_concern_text` |

Codes in the answer options (for example `discovery`, `kfs_review`) are what to type into the CSV.

## Step 3 — Recording responses

1. Give each respondent a code `S01`, `S02`, … in the order you collect them. Keep any paper form
   out of the repository; do not write names on it.
2. Enter one row per respondent in `docs/evaluation-template.csv` with `record_type = survey`.
3. Google Forms users: export to CSV, then remove name/email/timestamp columns and map the
   remaining columns to the template. Do not commit raw exports.

## Pre-set success thresholds (plan §3.2 — not yet evaluated)

- At least 12 valid responses (`consent_given = yes` with a role).
- At least 50% report budgeting `sometimes`/`never` **or** confidence ≤ 3.
- At least 50% of scheme seekers (Q6 = yes) report a `discovery` or `eligibility` difficulty.
- At least 60% rate the proposed tool 4 or 5.

Record results honestly even if a threshold is missed. Revise the problem statement rather than
changing responses or thresholds.

## Results

Enter data, then run `npm run validation:summary`. Results are computed only from rows in the CSV;
until real responses exist the summary reports **PENDING**.
