# ArthaCheck docs index

Organized by purpose. Historical milestone logs (`BUILD_LOG_M1…M9`,
`M2_REPORT`, etc.) were removed from the tree during the repository-hygiene
pass but remain in Git history; the consolidated outcome is `FINAL_AUDIT.md`.

## Specifications (what the product must do)

- `PRODUCT_SPEC.md` — product requirements and scope
- `UI_UX_SPEC.md` — screen-by-screen UX contract and verbatim copy
- `PREMIUM_UI_GUIDE.md` — generic visual reference (the two specs above win on
  any conflict)
- `FINANCE_CONTRACT.md` — deterministic finance interface between
  backend Python and the client fallback
- `HARDENING_PLAN.md` — verified privacy, finance, compliance and reliability
  findings plus the phased hardening acceptance criteria
- `HARDENING_REPORT.md` — final hardening evidence, before/after examples,
  tests, latency and residual risks
- `finance-golden-vectors.json` + `M7_GOLDEN_VECTORS.md` — golden vectors both
  implementations must satisfy

## Operations (how to run, deploy and verify)

- `ENVIRONMENT.md` — every environment variable, default and failure mode
- `DEPLOYMENT.md` — Vercel + Render procedure, secrets, rollback, verification
- `SECURITY_AUDIT.md` — latest security review findings
- `GEMINI_LIVE_FIX.md` — verified Gemini model configuration
- `FACULTY_DEMO.md` — guided walkthrough script
- `FINAL_AUDIT.md` — consolidated acceptance result across milestones

## Product evidence

- `screenshots/` — curated product screenshots (synthetic sample data only)

## Historical records

- `history/` — superseded build plan and milestone records, kept for
  provenance (`history/README.md`); per-milestone logs remain in Git history
