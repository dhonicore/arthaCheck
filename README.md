# ArthaCheck — Day 2 scaffold

Local-first MVP scaffold per `BUILD_PLAN.md` §13, **Day 2 only**: a React/Vite/TypeScript
client, an Express/TypeScript API with a `GET /health` endpoint, and a local SQLite schema
for `profile`, `expense`, `loan_document`, and `loan_field`.

Out of scope here: OCR, PDF parsing, scheme matching, budget APIs, and authentication.

## Run

```bash
npm install
npm run dev
```

- Client: http://localhost:5173 — shows the live API connection status.
- API health: http://localhost:3001/health (also exposed as `/api/health`).

The SQLite file is created at `server/data/arthacheck.db` on API startup and is gitignored.
Override the location with `DATABASE_PATH`; override the port with `PORT`.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

## Fictional demo data

```bash
npm run seed
```

Adds one fictional demo profile and a few expenses to the local database. No real personal
data is used. The seed is only available through this named development script.
