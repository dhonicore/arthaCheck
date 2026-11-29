# Changelog

All notable changes to the production application are recorded here.
(Hygiene pass: earlier milestone history lives in Git history and is
consolidated in `docs/FINAL_AUDIT.md`.)

## Unreleased (chore/repository-hygiene, from `rebuild/arthacheck-v2` @ `8108da9`)

### Removed

- Superseded V1 prototype: `client/` (Vite), `server/` (Express/SQLite), root
  `package.json` / `package-lock.json` workspaces, `scripts/`, `BUILD_PLAN.md`.
  Verified no imports from `web/` or `backend/` before removal.
- Generated evidence from version control: `web/artifacts/` (697 files —
  pass-by-pass PNGs, webm, base64 HTML reports), `backend/artifacts/`, and
  `docs/` milestone screenshots. Kept locally via `.gitignore`; history
  preserved. This also restores a representative GitHub language breakdown
  (previously skewed to ~56% HTML by two generated reports).
- Stale documentation from the active tree: `BUILD_LOG_M1…M9` plus
  `BUILD_LOG_MOTION`, `M2_REPORT`, `M3_ASSUMPTIONS`, `M3_AUDIT`, V1-era
  `PRODUCT_DESIGN`, `demo-script`, the validation kit
  (`EVALUATION_SUMMARY`, `evaluation-template.csv`, `evidence-to-claim`,
  `source-log`, `survey-questions`, `usability-test-script`), `plans/` notes,
  and the `2.0-*` / `2.1-*` / `m*-screenshots/` / `p0-safety/` image sets.
  Retained by purpose: all files listed in `docs/README.md`, including
  `M7_GOLDEN_VECTORS.md`.
- Screenshot-capture harnesses `web/scripts/capture-*.mjs`; verification
  harnesses `web/scripts/verify-*.mjs` retained.

### Added

- Professional root `README.md` (product, architecture, setup, verification,
  privacy, limitations, deployment) with curated synthetic-data screenshots in
  `docs/screenshots/`.
- `docs/README.md` index organized by purpose; `SECURITY.md`,
  `CONTRIBUTING.md`, `CHANGELOG.md`.
- CI: `web.yml` (npm ci → lint → typecheck → tests → production build,
  Node 22) and `backend.yml` (pip install from frozen `requirements.txt` →
  pytest → `pip-audit`, Python 3.14). No live secrets required.
- `.gitattributes` Linguist overrides; `.gitignore` now covers generated
  evidence, scratch files and local agent state.

### Changed

- `web/README.md` replaced (was create-next-app boilerplate) with a pointer
  to the root README.
- `AGENTS.md` updated to the current tree (no `client/`/`server/`, docs
  index, CI, hygiene workflow).

### Preserved (no behavior change)

- All application source, UI, animations, financial logic, OCR
  (`web/public/tesseract*` untouched), AI and security behavior.
- Deployment wiring unchanged: Vercel Root Directory `web/`, Render
  `rootDir: backend`.

## `8108da9` — production baseline (`rebuild/arthacheck-v2`)

Polish pass on scan-offer processing states; hardened proxy identity, AI
budgets and production PDF ingestion; deployment record and rollback
procedure in `docs/DEPLOYMENT.md`. Live at https://arthacheck.vercel.app.
Backend: Render service from root `render.yaml`.
