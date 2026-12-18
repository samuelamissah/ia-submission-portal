-- =============================================================================
-- 0003 — Fix infinite recursion in the admin_profiles RLS policy
--
-- The original admin_profiles_admin_write policy (0001) applied to ALL
-- commands, including SELECT, and queried admin_profiles from inside its own
-- policy. Postgres rejects that with:
--   42P17 infinite recursion detected in policy for relation "admin_profiles"
-- so a signed-in teacher could never read their own profile and was sent back
-- to the login page.
--
-- The fix moves the role check into a SECURITY DEFINER function (like
-- is_admin()), which reads the table without re-applying RLS.
--
-- Safe to run more than once.
-- =============================================================================

-- Is the current user an active admin / super_admin (allowed to manage staff)?
create or replace function public.is_admin_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_profiles
    where user_id = auth.uid()
      and role in ('admin', 'super_admin')
      and is_active = true
  );
$$;

revoke all on function public.is_admin_manager() from public, anon;
grant execute on function public.is_admin_manager() to authenticated, service_role;

drop policy if exists admin_profiles_admin_write on public.admin_profiles;
create policy admin_profiles_admin_write on public.admin_profiles
  for all to authenticated
  using (public.is_admin_manager())
  with check (public.is_admin_manager());
