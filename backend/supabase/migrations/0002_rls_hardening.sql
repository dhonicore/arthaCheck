-- ArthaCheck V2 — production RLS hardening (apply after 0001_v2_schema.sql).
--
-- Run this in the Supabase SQL Editor (it executes as the table owner) or with
-- a Postgres client using a privileged connection. It is idempotent.
--
-- Why: the publishable (anon) key can read the anonymized tables but must
-- never be able to write benchmark rows, read or delete session snapshots, or
-- invoke the cleanup RPC. The FastAPI service performs all writes with
-- SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS by design and stays server-side.
--
-- Verify afterwards (expect rowsecurity = true for all three tables, and only
-- one policy, "scheme rules are readable", on scheme_rule):
--   select tablename, rowsecurity from pg_tables
--     where schemaname = 'public'
--       and tablename in ('benchmark_anonymous','scheme_rule','session_snapshot');
--   select tablename, policyname, roles from pg_policies where schemaname = 'public';

-- Remove every legacy policy on the two private tables. The service role
-- bypasses RLS, so no anon/authenticated policy is required on either table.
do $$
declare
  policy_row record;
begin
  for policy_row in
    select tablename, policyname
      from pg_policies
     where schemaname = 'public'
       and tablename in ('benchmark_anonymous', 'session_snapshot')
  loop
    execute format('drop policy if exists %I on public.%I', policy_row.policyname, policy_row.tablename);
  end loop;
end $$;

alter table public.benchmark_anonymous enable row level security;
alter table public.session_snapshot enable row level security;
alter table public.scheme_rule enable row level security;

-- Explicit table privileges: anon/authenticated get no access to private data.
revoke all on table public.benchmark_anonymous from anon, authenticated;
revoke all on table public.session_snapshot from anon, authenticated;
revoke insert, update, delete on table public.scheme_rule from anon, authenticated;

-- Scheme rules are curated public reference data: read-only for browsers.
drop policy if exists "scheme rules are readable" on public.scheme_rule;
create policy "scheme rules are readable" on public.scheme_rule
  for select to anon, authenticated using (true);

-- Cleanup RPC must be callable only by the server-side service role.
create or replace function public.delete_expired_snapshots()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  delete from public.session_snapshot where expires_at < now();
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.delete_expired_snapshots() from public, anon, authenticated;
grant execute on function public.delete_expired_snapshots() to service_role;

-- Optional automatic cleanup. Enable pg_cron in the Supabase dashboard first,
-- then run (the function is SECURITY DEFINER, so the scheduled call succeeds):
--   select cron.schedule('arthacheck-snapshot-cleanup', '*/15 * * * *',
--     $$select public.delete_expired_snapshots()$$);
