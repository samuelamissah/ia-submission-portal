-- =============================================================================
-- IA Submission Management Portal — Initial schema
-- Target: Supabase PostgreSQL (Postgres 15+)
-- Run this in the Supabase SQL Editor, or via `supabase db push` / `psql`.
-- =============================================================================

create extension if not exists "pgcrypto";   -- gen_random_uuid()

-- -----------------------------------------------------------------------------
-- Enumerated domains (implemented as CHECK constraints for portability)
-- Courses:  'Public International Law' | 'International Trade Law'
-- Category: 'Regular' | 'PfD'
-- Category code (used for reference + storage folders):
--   PIL-REG | PIL-PFD | ITL-REG | ITL-PFD
-- -----------------------------------------------------------------------------

-- -----------------------------------------------------------------------------
-- 1. submission_sequences — atomic, race-free reference counters per category
-- -----------------------------------------------------------------------------
create table if not exists public.submission_sequences (
  category_code  text        primary key,
  last_value     bigint      not null default 0,
  updated_at     timestamptz not null default now(),
  constraint submission_sequences_code_chk
    check (category_code in ('PIL-REG','PIL-PFD','ITL-REG','ITL-PFD'))
);

comment on table public.submission_sequences is
  'Monotonic per-category counters used to generate human-readable submission references.';

-- -----------------------------------------------------------------------------
-- 2. submissions
-- -----------------------------------------------------------------------------
create table if not exists public.submissions (
  id                    uuid        primary key default gen_random_uuid(),
  reference             text        not null unique,
  category_code         text        not null,
  course                text        not null,
  student_category      text        not null,
  student_name          text        not null,
  student_id            text        not null,
  student_id_normalized text        not null,
  student_email         text        not null,
  original_filename     text        not null,
  storage_path          text        not null,
  file_size             bigint      not null,
  mime_type             text        not null,
  status                text        not null default 'received',
  email_status          text        not null default 'pending',
  ip_address            text,
  user_agent            text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint submissions_category_code_chk
    check (category_code in ('PIL-REG','PIL-PFD','ITL-REG','ITL-PFD')),
  constraint submissions_course_chk
    check (course in ('Public International Law','International Trade Law')),
  constraint submissions_student_category_chk
    check (student_category in ('Regular','PfD')),
  constraint submissions_email_status_chk
    check (email_status in ('pending','sent','failed')),
  constraint submissions_status_chk
    check (status in ('received','withdrawn')),
  -- Database-level duplicate prevention: one submission per student per course.
  constraint submissions_student_course_unique
    unique (student_id_normalized, course)
);

comment on table public.submissions is
  'Immutable student IA submissions. Documents live in a private storage bucket.';

create index if not exists submissions_category_code_idx on public.submissions (category_code);
create index if not exists submissions_course_idx        on public.submissions (course);
create index if not exists submissions_created_at_idx    on public.submissions (created_at desc);
create index if not exists submissions_email_status_idx  on public.submissions (email_status);
-- Case-insensitive search helpers
create index if not exists submissions_name_lower_idx    on public.submissions (lower(student_name));
create index if not exists submissions_ref_idx           on public.submissions (reference);

-- -----------------------------------------------------------------------------
-- 3. admin_profiles — authorised teachers (linked to auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.admin_profiles (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null unique references auth.users(id) on delete cascade,
  email       text        not null,
  full_name   text,
  role        text        not null default 'teacher',
  is_active   boolean     not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint admin_profiles_role_chk check (role in ('teacher','admin','super_admin'))
);

create index if not exists admin_profiles_user_id_idx on public.admin_profiles (user_id);

-- -----------------------------------------------------------------------------
-- 4. email_delivery_logs
-- -----------------------------------------------------------------------------
create table if not exists public.email_delivery_logs (
  id                  uuid        primary key default gen_random_uuid(),
  submission_id       uuid        not null references public.submissions(id) on delete cascade,
  recipient           text        not null,
  subject             text,
  status              text        not null default 'pending',
  attempts            integer     not null default 0,
  error_message       text,
  provider_message_id text,
  last_attempt_at     timestamptz,
  created_at          timestamptz not null default now(),
  constraint email_delivery_logs_status_chk
    check (status in ('pending','sent','failed'))
);

create index if not exists email_logs_submission_idx on public.email_delivery_logs (submission_id);
create index if not exists email_logs_status_idx     on public.email_delivery_logs (status);

-- -----------------------------------------------------------------------------
-- 5. system_settings — key/value application settings
-- -----------------------------------------------------------------------------
create table if not exists public.system_settings (
  key        text        primary key,
  value      jsonb       not null,
  updated_at timestamptz not null default now()
);

insert into public.system_settings (key, value) values
  ('submissions_open',        'true'::jsonb),
  ('max_upload_mb',           '25'::jsonb),
  ('confirmation_email_note', '""'::jsonb)
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- 6. audit_logs — administrative action trail
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id           uuid        primary key default gen_random_uuid(),
  actor_id     uuid,
  actor_email  text,
  action       text        not null,
  entity_type  text,
  entity_id    text,
  metadata     jsonb       not null default '{}'::jsonb,
  ip_address   text,
  created_at   timestamptz not null default now()
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_action_idx  on public.audit_logs (action);

-- =============================================================================
-- Helper functions
-- =============================================================================

-- Touch updated_at ------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

drop trigger if exists submissions_touch on public.submissions;
create trigger submissions_touch before update on public.submissions
  for each row execute function public.touch_updated_at();

drop trigger if exists admin_profiles_touch on public.admin_profiles;
create trigger admin_profiles_touch before update on public.admin_profiles
  for each row execute function public.touch_updated_at();

-- Is the current authenticated user an active administrator? -------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_profiles
    where user_id = auth.uid() and is_active = true
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Atomic reference generation -------------------------------------------------
create or replace function public.next_submission_reference(p_category_code text, p_pad int default 4)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next bigint;
begin
  if p_category_code not in ('PIL-REG','PIL-PFD','ITL-REG','ITL-PFD') then
    raise exception 'INVALID_CATEGORY_CODE: %', p_category_code using errcode = 'P0001';
  end if;

  insert into public.submission_sequences (category_code, last_value)
  values (p_category_code, 1)
  on conflict (category_code)
    do update set last_value = public.submission_sequences.last_value + 1,
                  updated_at = now()
  returning last_value into v_next;

  return p_category_code || '-' || lpad(v_next::text, p_pad, '0');
end; $$;

revoke all on function public.next_submission_reference(text, int) from public, anon, authenticated;
grant execute on function public.next_submission_reference(text, int) to service_role;

-- Atomic submission creation --------------------------------------------------
-- Generates the reference and inserts the row inside a single transaction.
-- Duplicate (student_id_normalized, course) raises SQLSTATE 23505 with a hint.
create or replace function public.create_submission(
  p_category_code  text,
  p_course         text,
  p_student_cat    text,
  p_student_name   text,
  p_student_id     text,
  p_student_id_norm text,
  p_student_email  text,
  p_original_filename text,
  p_storage_path   text,
  p_file_size      bigint,
  p_mime_type      text,
  p_ip_address     text,
  p_user_agent     text
)
returns public.submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref  text;
  v_row  public.submissions;
  v_open boolean;
begin
  -- Respect the global submissions switch (defaults to open if unset).
  select coalesce((value)::text::boolean, true)
    into v_open
    from public.system_settings where key = 'submissions_open';
  if v_open is false then
    raise exception 'SUBMISSIONS_CLOSED' using errcode = 'P0002';
  end if;

  v_ref := public.next_submission_reference(p_category_code);

  begin
    insert into public.submissions (
      reference, category_code, course, student_category, student_name,
      student_id, student_id_normalized, student_email, original_filename,
      storage_path, file_size, mime_type, ip_address, user_agent, email_status
    ) values (
      v_ref, p_category_code, p_course, p_student_cat, p_student_name,
      p_student_id, p_student_id_norm, p_student_email, p_original_filename,
      p_storage_path, p_file_size, p_mime_type, p_ip_address, p_user_agent, 'pending'
    )
    returning * into v_row;
  exception
    when unique_violation then
      raise exception 'DUPLICATE_SUBMISSION' using errcode = 'P0001';
  end;

  return v_row;
end; $$;

revoke all on function public.create_submission(
  text,text,text,text,text,text,text,text,text,bigint,text,text,text
) from public, anon, authenticated;
grant execute on function public.create_submission(
  text,text,text,text,text,text,text,text,text,bigint,text,text,text
) to service_role;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.submissions         enable row level security;
alter table public.submission_sequences enable row level security;
alter table public.admin_profiles      enable row level security;
alter table public.email_delivery_logs enable row level security;
alter table public.system_settings     enable row level security;
alter table public.audit_logs          enable row level security;

-- submissions: readable only by active admins. No anon access whatsoever.
drop policy if exists submissions_admin_select on public.submissions;
create policy submissions_admin_select on public.submissions
  for select to authenticated using (public.is_admin());

drop policy if exists submissions_admin_update on public.submissions;
create policy submissions_admin_update on public.submissions
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- email_delivery_logs
drop policy if exists email_logs_admin_all on public.email_delivery_logs;
create policy email_logs_admin_all on public.email_delivery_logs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- admin_profiles: an admin may read profiles; only super_admin may write.
drop policy if exists admin_profiles_self_select on public.admin_profiles;
create policy admin_profiles_self_select on public.admin_profiles
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists admin_profiles_admin_write on public.admin_profiles;
create policy admin_profiles_admin_write on public.admin_profiles
  for all to authenticated
  using (exists (select 1 from public.admin_profiles p
                 where p.user_id = auth.uid() and p.role in ('admin','super_admin') and p.is_active))
  with check (exists (select 1 from public.admin_profiles p
                 where p.user_id = auth.uid() and p.role in ('admin','super_admin') and p.is_active));

-- system_settings: admins can read/write. Public read is served server-side
-- via the service role, so no anon policy is required here.
drop policy if exists system_settings_admin_all on public.system_settings;
create policy system_settings_admin_all on public.system_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- audit_logs: admins can read; inserts happen via service role.
drop policy if exists audit_logs_admin_select on public.audit_logs;
create policy audit_logs_admin_select on public.audit_logs
  for select to authenticated using (public.is_admin());

-- submission_sequences: no policies → only the service role may touch it.

-- =============================================================================
-- Storage (private bucket)
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ia-submissions', 'ia-submissions', false, 26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Only active admins may read objects directly. Uploads/deletes use the service
-- role from the server, which bypasses RLS.
drop policy if exists ia_submissions_admin_read on storage.objects;
create policy ia_submissions_admin_read on storage.objects
  for select to authenticated
  using (bucket_id = 'ia-submissions' and public.is_admin());
