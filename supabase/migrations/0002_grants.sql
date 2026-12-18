-- =============================================================================
-- 0002 — Table privileges for the Supabase API roles
--
-- Newer Supabase projects no longer grant table privileges to the API roles
-- automatically. Without these grants every query fails with
-- "permission denied for table …" — even with the service role key — which
-- stops teachers from signing in (their admin_profiles row cannot be read).
--
-- Row Level Security (0001) still decides WHICH rows each role can see:
--   • service_role  — server-side only; bypasses RLS.
--   • authenticated — signed-in teachers; limited by the admin-only policies.
--   • anon          — the public; gets NO table access (students submit via
--                     server routes that use the service role).
--
-- Safe to run more than once.
-- =============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Server (service role): full access to every table and sequence.
grant all privileges on all tables    in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- Signed-in teachers: table access, filtered by RLS policies.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Public visitors: no direct table access.
revoke all on all tables in schema public from anon;

-- Apply the same rules to tables created in future migrations.
alter default privileges in schema public grant all on tables    to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
