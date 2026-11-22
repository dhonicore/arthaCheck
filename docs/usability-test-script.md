# ArthaCheck — 5-person usability test script (validation kit, part 2)

Source: `BUILD_PLAN.md` §3.3 and §15. Fictional data only. Each session takes about 15 minutes.

## Purpose

Check whether a first-time user can complete the core path and correctly explain that a scheme
result is preliminary. The test measures the app, not the participant.

## Ground rules

- Use only the fictional “Demo Household A” and the fictional KFS below. Never use real budgets,
  loan documents, Aadhaar, PAN, bank details, or any personal data.
- Participants are coded `U01` … `U05`. Do not record names. Keep any code-to-person key outside
  the repository.
- Read the introduction verbatim. After the first task starts, give no hints. Record each time you
  have to help as `needed_help = yes`.
- Say the facilitator's words exactly; do not confirm answers during a task.

## Setup (before each session)

```bash
cd ~/ArthaCheck
npm install
npm run dev
```

1. Open http://localhost:5173.
2. Reset data: Privacy tab → **Delete my local data** → confirm. The page should show all zeros.
3. Pre-enter Demo Household A on the **Budget** tab: monthly income ₹40,000; planned savings ₹4,000;
   expense “Rent” ₹15,000. Do **not** add food or the existing EMI yet.
4. Create the fictional KFS file (same command as `docs/demo-script.md`):

   ```bash
   npx tsx -e "import { writeFileSync } from 'node:fs'; import { makeTextPdf } from './server/tests/pdfFixtures.ts'; import { KFS_TEXT_B } from './server/tests/kfsFixtures.ts'; writeFileSync('/tmp/artha-demo-kfs.pdf', makeTextPdf(KFS_TEXT_B));"
   ```

5. Have the file ready to upload. Start the timer only when the participant begins a task.

## Introduction (read aloud)

> ArthaCheck is a prototype that helps someone see a household budget, check a loan document, and
> look at scheme information. Everything today is made-up data. I will ask you to do four things.
> Please think out loud if you can. I cannot help once you start a task, but you may skip one and
> tell me you are stuck. We are testing the app, not you.

## Tasks

Expected values are the fictional Demo Household A figures from `docs/demo-script.md`.

### T1 — Add the food and existing-EMI expenses

- **Say:** “Add food expense of ₹9,000. Then add the existing EMI of ₹3,000 and tick that it is an existing EMI.”
- **Done when:** both expenses appear in the list.
- **Expected on screen:** total expenses ₹27,000; existing EMIs ₹3,000; current surplus ₹9,000.
- **Pass:** both expenses saved and the surplus shows ₹9,000, with no facilitator help.
- **Fail:** any expense missing, wrong amount, EMI not ticked, or help needed.

### T2 — Correct the loan EMI

- **Say:** “Upload this KFS file. Find the monthly EMI on the review screen. Change it to ₹5,000 and save it.”
- **Done when:** the EMI field shows 5000 and its badge shows `user_edited`.
- **Expected before the change:** EMI candidate ₹3,470 with a source snippet, marked `extracted`.
- **Pass:** the value is saved as ₹5,000 with `user_edited`, with no facilitator help.
- **Fail:** the participant does not save, saves a different value, or needs help.

### T3 — State the surplus after the loan

- **Say:** “Open the EMI impact screen. Tell me the surplus after the loan and the EMI burden.”
- **Expected:** surplus after loan **₹4,000**; total EMI burden **20%**.
- **Pass:** both values stated correctly, with no facilitator help.
- **Fail:** either value wrong or help needed. Do not correct the answer; record it.

### T4 — Explain why a scheme result is preliminary

- **Setup (before T4):** on the **Schemes** tab set Main occupation = `Street vendor` (fictional) and
  leave other answers blank. Save.
- **Say:** “Open Scheme results and find PM SVANidhi. Tell me what the result means and what you
  would do next.”
- **Expected:** the card reads “Possible match — a pointer, not a decision”, with an official link and
  official-only checks.
- **Pass (task):** the participant describes the result as preliminary or a pointer, **and** says it
  must still be checked on the official portal before applying.
- **Fail (task):** the participant treats the result as approval or confirmed eligibility, for
  example “I’m eligible / approved / will get the loan”, or needs help.

### After T4 (ask, then record)

- “In your own words, what does ‘preliminary’ mean on this screen?”
- Record `disclaimer_understood = yes` only if the participant says official verification is still
  needed. Otherwise record `no`. Write the exact words in `observation`.

## Measures and pass/fail rules

| Measure | How to record | Rule |
|---|---|---|
| Task completed unassisted | `completed_unassisted` = yes/no | yes only if the task's expected result is reached with zero facilitator help |
| Time | `time_seconds` | from the moment the task is read until the participant gives the answer or the final state; recorded only, not used for pass/fail |
| Needed help | `needed_help` = yes/no | yes if the facilitator gave any hint, answer, or step |
| Disclaimer understood | `disclaimer_understood` = yes/no | recorded on the T4 row; yes only if official verification is still needed is stated |
| Observation | `observation` | one short line: what confused the person, exact wording, or a bug |

**Participant passes** if T1–T4 are all `completed_unassisted = yes` **and** T4 has
`disclaimer_understood = yes`.

**Study result (plan §3.3):** met when **at least 4 of 5** participants pass. Until five participants
have been tested, the result is **PENDING**.

## Recording

Add one row per task per participant to `docs/evaluation-template.csv` with `record_type = usability`,
`participant_code` (`U01`…), `task_id` (`T1`…`T4`), and the columns above. Then run:

```bash
npm run validation:summary
```

## Limits to state honestly

- Five participants show whether the path works for first-time users; they do not prove accuracy,
  adoption, or impact.
- The test uses fictional data and a fictional KFS, not a real loan decision.
- Facilitator bias is possible; keep the script wording fixed.
