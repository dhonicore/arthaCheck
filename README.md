# ArthaCheck

Local-first household cash-flow and KFS-review prototype for a college MVP demo. React/Vite/TypeScript
client, Express/TypeScript API, and a local SQLite database. No cloud account, login, or external
service is required.

Repository: https://github.com/dhonicore/ArthaCheck

## Setup and run (exact commands)

```bash
git clone https://github.com/dhonicore/ArthaCheck.git
cd ArthaCheck
npm install
npm run dev
```

- Client: http://localhost:5173
- Health: http://localhost:3001/health (also `/api/health`)
- Checks: `npm run typecheck && npm test && npm run build`
- Optional fictional seed profile: `npm run seed`

`npm run dev` starts both workspaces via `scripts/dev.mjs`. Environment overrides: `DATABASE_PATH`
(SQLite file), `UPLOAD_DIR` (temporary PDFs), and `PORT` (API port, default 3001).

## Architecture

| Layer | Location | Responsibility |
|---|---|---|
| Client | `client/src/pages/` | Budget, KFS review, EMI impact, scheme questionnaire/results, privacy; all numbers come from the API |
| API | `server/src/routes/` | `/api/budget`, `/api/expenses`, `/api/documents`, `/api/impact`, `/api/schemes`, `/api/privacy` |
| Pure logic | `server/src/services/` | `calculations.ts`, `kfsParser.ts`, `matcher.ts`, `loanImpact.ts`; no React/Next/AI dependencies |
| Storage | `server/src/db/` | SQLite schema and repository; uploads live in gitignored `server/uploads/` |
| Catalogue | `server/src/data/schemes.v1.json` | 15 versioned scheme records with source links and unverified rules |

API base URL is configurable with `VITE_API_BASE_URL` (see `client/.env.example`).

## Key innovation

One screen per decision, with the evidence attached: integer-rupee budget calculations show their
inputs and formulas; a KFS PDF yields editable candidates with source snippets, confidence, and
`extracted`/`user_edited` provenance; loan impact is computed only from a user-confirmed EMI; and
scheme results show rule-level reasons and official-only checks. Extraction never auto-confirms,
and existing EMIs are counted exactly once. See `docs/M2_REPORT.md` and `docs/M3_AUDIT.md`.

## Limitations

- **Only 5 of 15 scheme rulesets are verified** (PMJDY, PMSBY, PMJJBY, e-Shram, PM SVANidhi). The other 10 remain unverified and always return `information_only`. Five official links are still broken. See `docs/source-log.md`. Even verified rules are simplified preliminary prompts, not validated screening.
- No OCR: only text-based PDFs up to 5 MB are supported.
- No Kannada UI, no authentication, no bank integration, no loan application or complaint submission.
- No genuine survey responses (0 of 12–20) and no 5-person usability results yet; `docs/evaluation-template.csv` is empty by design.
- The app is a decision-support prototype, not financial, legal, or credit advice.

## Demo and reset

Follow `docs/demo-script.md` for the frozen fictional dataset (income ₹40,000 → current surplus
₹9,000 → confirmed EMI ₹5,000 → surplus after loan ₹4,000 → 20% burden).

Reset local data before and after a demo — Privacy tab → **Delete my local data** (with confirmation),
or:

```bash
curl -X DELETE http://localhost:3001/api/privacy/data
```

This removes budget, expenses, KFS files/records, extracted fields, and saved scheme answers. The
empty SQLite file remains but is gitignored; repeat deletion is safe.
