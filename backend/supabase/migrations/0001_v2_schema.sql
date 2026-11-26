-- ArthaCheck V2 — M9 data schema.
-- Only anonymized benchmarks, four hardcoded scheme rules and optional,
-- already-sanitized session snapshots are stored. Raw KFS bytes, OCR text,
-- PAN/Aadhaar/phone/account numbers and document images are NEVER stored here.

create extension if not exists pgcrypto;

-- Anonymized benchmark rows: coarse buckets only, no identifiers or text.
create table if not exists public.benchmark_anonymous (
  id uuid primary key default gen_random_uuid(),
  principal_bucket text not null check (principal_bucket in ('lt_1l','1l_5l','5l_10l','gt_10l')),
  emi_bucket text not null check (emi_bucket in ('lt_5k','5k_10k','10k_25k','gt_25k')),
  tenure_bucket text not null check (tenure_bucket in ('lt_12','12_24','25_60','gt_60')),
  apr_band text not null check (apr_band in ('lt_12','12_18','18_25','gt_25')),
  foir_band text not null check (foir_band in ('safe','caution','danger','unknown')),
  surplus_band text not null check (surplus_band in ('positive','negative','shock_negative')),
  created_at timestamptz not null default now()
);

create index if not exists benchmark_anonymous_created_at_idx
  on public.benchmark_anonymous (created_at desc);

-- Four scheme rules copied from the verified M6 sources. No eligibility claim.
create table if not exists public.scheme_rule (
  id text primary key check (id in ('pm_mudra','pmegp','pm_svanidhi','pmay_u2')),
  name text not null,
  purpose text not null check (purpose in ('business','vending','home')),
  benefit_kind text not null check (benefit_kind in ('none','rate_subsidy','principal_subsidy')),
  benefit_value numeric(6,3) not null default 0,
  comparison_cap integer not null check (comparison_cap > 0),
  official_url text not null check (official_url like 'https://%'),
  source_checked_on date not null,
  display_note text not null,
  updated_at timestamptz not null default now()
);

alter table public.scheme_rule enable row level security;
create policy "scheme rules are readable" on public.scheme_rule
  for select using (true);

-- Optional session snapshot: the payload is the already-sanitized merged audit
-- JSON from M8. It expires automatically; raw uploads are never written here.
create table if not exists public.session_snapshot (
  id uuid primary key default gen_random_uuid(),
  payload jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists session_snapshot_expires_at_idx
  on public.session_snapshot (expires_at);

create or replace function public.delete_expired_snapshots()
returns integer
language plpgsql
as $$
declare
  removed integer;
begin
  delete from public.session_snapshot where expires_at < now();
  get diagnostics removed = row_count;
  return removed;
end;
$$;

-- Optional pg_cron scheduling (enable the extension in the Supabase dashboard):
-- select cron.schedule('arthacheck-snapshot-cleanup', '*/15 * * * *',
--   $$select public.delete_expired_snapshots()$$);
