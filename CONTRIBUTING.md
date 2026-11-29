# Contributing to ArthaCheck

## Branches

- Production work happens on `rebuild/arthacheck-v2`. Do not merge into `main`
  without explicit instruction.
- Create hygiene or feature branches from `rebuild/arthacheck-v2`
  (e.g. `chore/repository-hygiene`). Do not commit directly unless asked.

## Workflow

1. Read `DESIGN.md`, `docs/PRODUCT_SPEC.md`, `docs/UI_UX_SPEC.md` and
   `docs/history/BUILD_PLAN_V2.md` before designing or building. The specs override
   `docs/PREMIUM_UI_GUIDE.md` on any conflict.
2. Keep changes scoped to one milestone or task; report conflicts instead of
   guessing. Never remove an entry path, red-flag family, survival state,
   slider, trigger or action module to "simplify".
3. Never implement financial arithmetic in an LLM prompt, UI component or
   database trigger. Deterministic math lives in
   `backend/app/services/*_math.py`, mirrored in `web/src/lib/*.ts` with
   golden-vector parity.
4. Do not commit `.env` files, secrets, screenshots of real documents, or
   generated Playwright evidence (`web/artifacts/` is git-ignored; use the
   `web/scripts/verify-*.mjs` harnesses and keep evidence local).

## Verification (required before review)

```bash
cd web && npm ci && npm run typecheck && npm run lint && npm test && npm run build
cd ../backend && python -m pytest -q
```

New behavior needs tests with golden vectors where money is involved, plus a
Playwright check at 1440px and 390px (no horizontal overflow, no sub-24px
touch targets, tabular numerals stable during slider drags).

## Commit and review rules

- No history rewriting on shared branches. No automatic commits, pushes,
  merges or deploys — review first.
- CI (`.github/workflows/`) runs frontend lint, typecheck, tests and
  production build, plus backend tests and a `pip-audit` of production
  dependencies, without requiring live Gemini or Supabase secrets.
