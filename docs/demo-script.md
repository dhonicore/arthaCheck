# ArthaCheck — reproducible 5-minute demo script

**Rule:** use only fictional data. No real PDFs, accounts, Aadhaar, PAN, or personal financial
figures. This script matches the frozen demo dataset in `BUILD_PLAN.md` §16.

## Setup (clean machine)

```bash
cd ~/ArthaCheck
npm install
npm run dev
```

- Client: http://localhost:5173
- API health: http://localhost:3001/health
- Checks: `npm run typecheck && npm test && npm run build`

## Reset before the demo

On the **Privacy** tab choose **Delete my local data → Delete**, and confirm. Alternatively:

```bash
curl -X DELETE http://localhost:3001/api/privacy/data
```

The SQLite file stays on disk but all budget, expenses, KFS records/files, extracted fields, and
scheme answers are removed. Repeat deletion is safe.

## Frozen fictional dataset

| Item | Value |
|---|---|
| Monthly income | ₹40,000 |
| Essentials | ₹24,000 (rent ₹15,000 + food ₹9,000) |
| Existing EMI | ₹3,000 (category `Existing EMI`, "This is an existing EMI" checked) |
| Planned savings | ₹4,000 |
| Current surplus | **₹9,000** = 40,000 − 27,000 − 4,000 |
| KFS file | Fictional text-based PDF, `KFS_TEXT_B` from `server/tests/kfsFixtures.ts` |
| Extracted EMI | ₹3,470 (candidate only) |
| Confirmed new EMI | **₹5,000** (explicitly corrected by the user) |
| Surplus after loan | **₹4,000** |
| Total EMI burden | **20%** = (3,000 existing + 5,000 new) / 40,000 × 100 |

Generate the fictional PDF locally (it is not committed; personal PDFs are gitignored):

```bash
npx tsx -e "import { writeFileSync } from 'node:fs'; import { makeTextPdf } from './server/tests/pdfFixtures.ts'; import { KFS_TEXT_B } from './server/tests/kfsFixtures.ts'; writeFileSync('/tmp/artha-demo-kfs.pdf', makeTextPdf(KFS_TEXT_B));"
```

## Walkthrough

| Time | Screen | Action and expected result |
|---|---|---|
| 0:00–0:35 | Intro | “A budget, a loan PDF, and scheme information usually live separately. This prototype brings only decision-critical facts together and keeps the user in control.” |
| 0:35–1:15 | Budget | Enter income ₹40,000, savings ₹4,000. Add rent ₹15,000, food ₹9,000, and existing EMI ₹3,000 with the EMI checkbox. Show **current surplus ₹9,000**, total expenses ₹27,000, existing EMIs ₹3,000. Point to the formula. |
| 1:15–2:25 | KFS review | Upload `/tmp/artha-demo-kfs.pdf`. Show all eight candidates with source snippets and confidence; EMI ₹3,470, APR 11.25%, tenure 2 years, fee ₹1,000. Say: “These are candidates, not trusted facts.” |
| 2:25–3:05 | KFS review → EMI impact | Use **Enter manually** on EMI, type 5,000, **Confirm and save**. Show provenance `user_edited`. Refresh to show it persisted. Open **EMI impact**: current surplus ₹9,000, proposed EMI ₹5,000, surplus after loan **₹4,000**, total EMI burden **20%**. State: “This is a cash-flow signal, not credit advice or approval.” |
| 3:05–4:00 | Schemes → Scheme results | Save a fictional profile (for example occupation `unorganised worker`, bank account `yes`). Open results. Ten cards read **Information only** because their rules are unverified; the five verified schemes (PMJDY, PMSBY, PMJJBY, e-Shram, PM SVANidhi) may show preliminary statuses from the answers. Read one card's official-only checks and open its source link. Do not claim eligibility — see `docs/source-log.md`. |
| 4:00–4:30 | Privacy | Explain local-only storage: budget, KFS file/metadata, extracted candidates, optional scheme answers. Show **Delete my local data** and its confirmation. State that no application, score, or credential is submitted. |
| 4:30–5:00 | Close | Evidence: 69/69 automated tests, typecheck/build green, M3 audit in `docs/M3_AUDIT.md`. Limitations: no OCR, text PDFs only, 15 schemes with 10 unverified rulesets and 5 broken official links; survey and 5-person usability test are pending. |

## If a live step fails

- PDF upload: show the KFS parser/API tests and the pre-recorded values above; never substitute a real document.
- Scheme link: open the catalogue entry in the UI and read `docs/source-log.md` — broken links are a known limitation, not a demo failure.
- Rehearse the script twice offline before presenting.

After the demo, use Privacy → **Delete my local data** again so no fictional data remains.
