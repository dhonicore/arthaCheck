# M1 build log — scaffold, design tokens and quality harness

**Date:** 2026-11-23 · **Branch:** `rebuild/arthacheck-v2` · **Scope:** M1 only (no Screen 1/2 features).
**Rule followed:** `AGENTS.md` → `DESIGN.md` → `PRODUCT_SPEC.md` → `UI_UX_SPEC.md` → `PREMIUM_UI_GUIDE.md`.
**V1 preservation:** `client/` and `server/` were not modified. Root `package.json` gained additive `*:v2*` scripts only.

## Three-pass UI workflow

| Pass | Focus | Result | Evidence |
| :--- | :--- | :--- | :--- |
| 1 | Structure & hierarchy, zero animation | Palette, typography, radii and shadcn primitive demos rendered at both viewports. No overflow, no console errors. Findings: 25px tab triggers, 24px links, 12px slider thumb, Next dev badge overlay. | `web/artifacts/m1/pass1-{shell,tokens}-{desktop-1440,mobile-390}.png`, `pass1-diagnostics.json` |
| 2 | Tactile feel | Added `motion/react` springs (`stiffness: 400, damping: 30`) for figures and the moving pill; honours `useReducedMotion`; added skeleton loader, keyboard focus, 48px tabs/links and a 48px slider hit area; disabled the Next dev badge. | `web/artifacts/m1/pass2-*.png`, `pass2-diagnostics.json` |
| 3 | Subtraction audit | Removed the redundant radii card, all status badges, the outline button, the separator and the pass badge; made the primary action the only loud button. Re-captured at both viewports: no overflow, no console errors, correct tokens. | `web/artifacts/m1/pass3-*.png`, `pass3-diagnostics.json` |

The remaining 24×24 element reported by the diagnostics is the decorative spring pill (`motion.div`), not an interactive control.

## Acceptance criteria

| AC | Status | Verification |
| :-- | :--- | :--- |
| M1.1 | PASS (with documented deviation) | `npm run dev:v2:web` serves `/` (blank shell) and `/tokens`; `npm run dev:v2:api` serves `/health` and `/api/health` → HTTP 200 with Pydantic-validated JSON. Root `npm run dev` intentionally still starts V1. |
| M1.2 | PASS | `globals.css` defines every token from `DESIGN.md`; `/tokens` renders all 11 colours, 12/16/9999px radii, ambient shadow, Plus Jakarta Sans UI and JetBrains Mono tabular figures. Diagnostics confirm computed `font-variant-numeric: tabular-nums`. |
| M1.3 | PASS | `shadcn init` + `shadcn add card badge input tabs slider skeleton tooltip separator`; all page controls are shadcn primitives. No hand-rolled button/input/dialog. |
| M1.4 | PASS | `web/src/components/spring-demo.tsx` uses `motion/react` `useSpring` with `stiffness: 400, damping: 30` on ₹1,00,000 → ₹94,800 and a spring-animated pill. |
| M1.5 | PASS | `@playwright/mcp` configured in `opencode.json`; `web/scripts/capture.mjs` captured 12 screenshots (3 passes × 2 routes × 1440/390) into `web/artifacts/m1/`, inspected each pass and logged diagnostics. |
| M1.6 | PASS | This file records all three passes, findings, fixes and evidence paths. |

## Verification commands and results

- `cd web && npm run typecheck` → clean
- `cd web && npm run lint` → clean
- `cd web && npm run build` → clean; static routes `/`, `/tokens`
- `cd backend && uv run pytest` → 2 passed (1 Starlette `httpx2` deprecation warning)
- `cd backend && uv run uvicorn app.main:app --host 127.0.0.1 --port 8000` → started; `curl /health` and `curl /api/health` → 200
- `node web/scripts/capture.mjs --pass=N` → 4 screenshots + diagnostics per pass; zero console errors, zero horizontal overflow

## Files added / changed

Added: `web/` (Next.js App Router app, shadcn primitives, token CSS, spring demo, capture script, screenshots), `backend/` (FastAPI app, Pydantic schema, config, optional Supabase client, health tests, `pyproject.toml`, `.env.example`, `uv.lock`), `opencode.json`, this log.
Modified: root `package.json` (additive scripts only). Updated `BUILD_PLAN_V2.md` status note.

## Open items / blockers

1. **AC-M1.1 interpretation:** root `npm run dev` deliberately remains the V1 command to preserve the existing implementation; use `npm run dev:v2:web` and `npm run dev:v2:api` for V2.
2. `npm audit` in `web/` reports 4 moderate advisories in transitive shadcn/Radix dependencies; not changed in M1 (no dependency upgrades beyond required scaffold).
3. Supabase is wired but unconfigured (`backend/.env.example`); no tables, queries or credentials in M1, as specified.
4. Obsidian mode remains optional/deferred per the UI spec.
5. `next dev` generated `web/AGENTS.md` (untracked) containing Next.js agent rules; its referenced docs were read before editing App Router files. It was left in place as generated.
6. Starlette deprecation warning recommends `httpx2` for `TestClient`; harmless in M1.
7. Nothing was committed.
