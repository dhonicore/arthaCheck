# ArthaCheck — Agent & Contributor Rules (V2 rebuild)

These rules are binding for every agent, assistant and contributor working in this repository.
They implement `docs/PRODUCT_SPEC.md`, `docs/UI_UX_SPEC.md` and `docs/PREMIUM_UI_GUIDE.md`.

## 0. Source of truth and precedence

- Before **any** planning, design or UI work, read `DESIGN.md`, `docs/PRODUCT_SPEC.md`, `docs/UI_UX_SPEC.md`, and the historical build plan `docs/history/BUILD_PLAN_V2.md`.
- The **product and UI/UX specifications override generic examples** in `docs/PREMIUM_UI_GUIDE.md` (dark palette, Geist font, Linear/Vercel look, blue accent, 3-column grids, two-scheme comparison example).
- The superseded V1 prototype (`client/`, `server/`) was removed from the tree
  during the repository-hygiene pass; its history remains in Git. Never
  reintroduce V1 limitations (local SQLite/Express as the target stack,
  regex-only KFS parsing, 15-scheme general catalogue, "no Tailwind" rule).
- The production application lives in `web/` (Next.js frontend) and `backend/`
  (FastAPI backend). Generated Playwright evidence (`web/artifacts/`,
  `backend/artifacts/`) is git-ignored — keep it local, never commit it.
  Curated screenshots live in `docs/screenshots/` (synthetic data only).
  `docs/README.md` indexes the documentation by purpose.
- Work on the current branch (`chore/repository-hygiene`, tracking the
  production branch `rebuild/arthacheck-v2`) unless explicitly instructed
  otherwise. Do not merge into `main` or `rebuild/arthacheck-v2` without
  explicit instruction. Do not commit automatically; do not implement
  application features until directed. CI (`.github/workflows/`) must stay
  green; it requires no live secrets.

## 1. Scope integrity — no feature removal or substitution

- Every feature in `docs/PRODUCT_SPEC.md` and `docs/UI_UX_SPEC.md` is in scope. `docs/history/BUILD_PLAN_V2.md` maps each one to a milestone with acceptance criteria.
- Optional-labelled items are still specified: **KFS Diff Mode**, **Obsidian mode**, **10%-pay-drop shock mode** must appear in the plan and cannot be silently dropped. The UI spec explicitly exposes the KFS Diff entry point, so it is not optional in the UI.
- Where the two specs differ in detail, implement the **union**: e.g. the government credit matcher compares all four schemes (PM Mudra, PMEGP, PM SVANidhi, PMAY), even though the UI guide example names only two.
- No "simplification" may remove an entry path, a red-flag family, a survival state, a slider, a trigger condition, an action module or a language.

## 2. Mandatory architecture and stack

- Frontend: **Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui primitives, `motion/react`**. No hand-rolled CSS widgets when a shadcn primitive exists.
- Client document layer: **PDF.js renderer with bounding-box citation highlighting** plus a **local-first regex PII scrubber** that strips Name, PAN, Aadhaar, Phone and Account Number **in-browser before any network transmission**.
- Backend: **Python + FastAPI** with Pydantic schemas; **PyMuPDF/pdfplumber** for digital KFS coordinates, **Gemini 2.5 Flash structured outputs** (JSON Schema + field confidence) for scans/screenshots and clause auditing; deterministic math in pure Python; **Supabase/PostgreSQL** for anonymized benchmarks, hardcoded scheme rules and auto-deleting session snapshots; **Bhashini / Sarvam / Edge TTS** for Hindi, Kannada and Tamil audio.
- Never implement financial arithmetic in an LLM, prompt, UI component or database trigger. LLMs read, extract, explain and translate only.

## 3. Design enforcement (see `DESIGN.md`)

- Use only the specified tokens: canvas `#F8FAFC`, surface `#FFFFFF`, border `#E2E8F0`, ink `#0F172A`, muted `#475569`, action `#1E40AF`, safe `#059669`, caution `#D97706`, danger `#DC2626`, shock tint `#FEF2F2`, sandbox `#F1F5F9`.
- Typography: `Plus Jakarta Sans` / `Inter` for UI; `JetBrains Mono` / `Inter` with `tabular-nums` for every financial figure.
- Radii `16px` cards, `12px` inputs, pills `9999px`; hairline borders and the single ambient shadow. Minimum `48×48px` touch targets; WCAG AA+ contrast.
- Red is reserved for genuine cashflow danger; amber means *verify*; indigo is the only primary action colour and the citation highlight.
- Reproduce specified copy verbatim (privacy pill, dropzone, receipt labels, FOIR pills, survival cards, slider presets, CTA, scanning checklist). Do not rename `FOIR`, `True APR`, `Cash in Hand` or the scheme names.
- Jargon tooltips must use the user's own numbers. Zero dark patterns; no unapproved advice/eligibility claims.

## 4. Three-pass UI workflow (mandatory for every major view)

1. **Pass 1 — Structure & hierarchy:** real data, correct spacing and hierarchy, **zero animations**.
2. **Pass 2 — Tactile feel:** responsive layout, skeleton loaders, optimistic reversible states, spring transitions (`stiffness: 400, damping: 30` default), keyboard access, haptics where specified.
3. **Pass 3 — Subtraction audit:** audit against `DESIGN.md` and cut ~30% of visual noise until only the primary action stands out.

Do not skip passes or merge them into one mega-prompt. Guide-only extras (e.g. `Cmd+K` palette) are optional and never override spec copy or hierarchy.

## 5. Playwright visual verification (mandatory)

- After **each** pass, and before marking any screen done, run Playwright and **inspect** screenshots of the affected route at **1440px** and **390px**.
- Check: horizontal overflow, spacing rhythm, contrast, touch-target sizes, long labels, zero/error/loading states, and that tabular numerals do not jitter during slider drags.
- Fix every finding and re-capture. Generated evidence stays local
  (`web/artifacts/` is git-ignored); only curated synthetic-data screenshots
  in `docs/screenshots/` are committed. A screen without 1440px + 390px
  evidence is not complete.
- Wire `@playwright/mcp` into the agent's `opencode.json` when configuring the environment; the check protocol above applies regardless of tooling.

## 6. Behavior, safety and verification gates

- Lead with value before friction: no budget form before the Screen 1 audit.
- Low-confidence (`verify`) extracted fields are amber and require one-tap confirmation **before** math runs.
- Hardcoded RBI checks (3-working-day quote validity, cooling-off disclosure, no unstated charges) run alongside LLM semantic clause analysis; every red flag carries a clause quote, rupee impact and a working "See in PDF" citation.
- All displayed numbers are traceable to stored inputs and deterministic formulas; include unit tests with golden vectors (net disbursal, IRR/APR, FOIR, 3-state survival, scheme EMI delta).
- PII never reaches external LLM APIs; raw uploads auto-delete; shared verdict images hide exact salary.
- Motion respects `prefers-reduced-motion`.

## 7. Repository hygiene (applies to every change)

- Keep the tree production-clean: no generated evidence, scratch scripts,
  local agent state or personal documents in version control. Check
  `.gitignore` and `CONTRIBUTING.md` when in doubt.
- The vendored Tesseract WASM assets under `web/public/tesseract*/` are
  intentional (offline OCR) — do not remove or relocate them without a
  migration that keeps OCR working.
- Deployment wiring is frozen: Vercel Root Directory `web/`, Render
  `rootDir: backend`. Do not change deployment branches or the GitHub default
  branch without explicit instruction.

## 8. Working agreement

- Keep changes scoped to the current milestone in `docs/history/BUILD_PLAN_V2.md`; report conflicts and missing requirements instead of guessing.
- Do not modify specs silently. If a spec is ambiguous, record the ambiguity in the build log and implement the interpretation that preserves the most specified behavior.
- Do not commit unless explicitly asked.
