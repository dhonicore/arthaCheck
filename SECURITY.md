# Security policy

## Scope

ArthaCheck processes loan documents that may contain personal identifiers. The
production deployment therefore treats privacy as a correctness property, not a
nice-to-have. Full technical review: `docs/SECURITY_AUDIT.md`.

## Guarantees

- PII (name, PAN, Aadhaar, phone, account number) is scrubbed **in the browser
  before any network transmission** (`web/src/lib/pii-scrubber.ts`); a
  server-side scrubber re-checks defence-in-depth (`backend/app/services/pii.py`).
- Document AI (Gemini) receives only locally sanitized text plus a redacted
  image, with the document explicitly delimited as untrusted data. PII never
  reaches external LLM APIs.
- Raw uploads auto-delete; expiring session snapshots are the only stored
  artifact, and only when Supabase is configured.
- Shared verdict images and audio explainers never expose salary figures.
- Vercel security headers (including a restrictive CSP) are pinned in
  `web/vercel.json`; the backend enforces per-IP rate limits and
  proxy-header trust rules (see `backend/.env.example`).

## Reporting a vulnerability

Do **not** open a public issue for security reports. Contact the repository
maintainer privately with: affected route or service, reproduction steps using
synthetic data only (never real KFS documents), and the observed vs expected
behavior. Reports are acknowledged within 7 days; fixes ship before disclosure.

## Secrets hygiene

- Never commit `.env`, API keys, or service-role keys. Only `.env.example`
  files belong in version control.
- `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are server-side only and
  must never be exposed to the browser (no `NEXT_PUBLIC_` prefix).
- CI runs on synthetic fixtures and requires no live secrets.
