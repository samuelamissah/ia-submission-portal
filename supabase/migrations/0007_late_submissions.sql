-- =============================================================================
-- 0007 — Late submissions
--
-- After the deadline, staff can keep the portal open for late submissions.
-- Each one is permanently flagged so staff can tell who submitted late.
-- Submissions made on time are locked after the deadline: they cannot be
-- replaced by a late one.
--   is_late      true when the student started submitting after the deadline
--   deadline_at  the deadline that applied at the time
--
-- Existing submissions are not changed (they stay is_late = false).
-- Also applies the one-submission-per-student rule from 0006 in case that
-- migration has not been run. Safe to run more than once.
-- =============================================================================

alter table public.submissions
  add column if not exists is_late     boolean     not null default false,
  add column if not exists deadline_at timestamptz;

create index if not exists submissions_is_late_idx on public.submissions (is_late) where is_late;

-- Stop with a clear message if any student already has two active submissions.
do $$
declare
  v_ids text;
begin
  select string_agg(student_id_normalized, ', ') into v_ids
    from (
      select student_id_normalized
        from public.submissions
       where status = 'received'
       group by student_id_normalized
      having count(*) > 1
    ) d;
  if v_ids is not null then
    raise exception 'These student IDs have more than one active submission: %. Resolve them, then run this again.', v_ids;
  end if;
end $$;

create unique index if not exists submissions_active_student_uidx
  on public.submissions (student_id_normalized)
  where status = 'received';

drop index if exists public.submissions_active_student_course_uidx;

-- New version that records lateness. The previous 14-argument version is kept
-- so the currently deployed app keeps working until the new code is deployed.
create or replace function public.create_submission(
  p_category_code     text,
  p_course            text,
  p_student_cat       text,
  p_student_name      text,
  p_student_id        text,
  p_student_id_norm   text,
  p_student_email     text,
  p_original_filename text,
  p_storage_path      text,
  p_file_size         bigint,
  p_mime_type         text,
  p_ip_address        text,
  p_user_agent        text,
  p_replace           boolean,
  p_is_late           boolean,
  p_deadline_at       timestamptz
)
returns public.submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref    text;
  v_row    public.submissions;
  v_old_id uuid;
  v_old_late boolean;
  v_open   boolean;
begin
  -- Respect the global submissions switch (defaults to open if unset).
  select coalesce((value)::text::boolean, true)
    into v_open
    from public.system_settings where key = 'submissions_open';
  if v_open is false then
    raise exception 'SUBMISSIONS_CLOSED' using errcode = 'P0002';
  end if;

  -- Lock the student's current submission, whichever course it was for.
  select id, is_late into v_old_id, v_old_late
    from public.submissions
   where student_id_normalized = p_student_id_norm
     and status = 'received'
   for update;

  if v_old_id is not null and not coalesce(p_replace, false) then
    raise exception 'DUPLICATE_SUBMISSION' using errcode = 'P0001';
  end if;

  -- After the deadline, a submission made on time is locked: a late
  -- submission may never replace it. (A late one may replace a late one.)
  if v_old_id is not null and coalesce(p_is_late, false) and not coalesce(v_old_late, false) then
    raise exception 'ON_TIME_LOCKED' using errcode = 'P0001';
  end if;

  if v_old_id is not null then
    update public.submissions
       set status = 'replaced', replaced_at = now(), updated_at = now()
     where id = v_old_id;
  end if;

  v_ref := public.next_submission_reference(p_category_code);

  begin
    insert into public.submissions (
      reference, category_code, course, student_category, student_name,
      student_id, student_id_normalized, student_email, original_filename,
      storage_path, file_size, mime_type, ip_address, user_agent, email_status,
      is_late, deadline_at
    ) values (
      v_ref, p_category_code, p_course, p_student_cat, p_student_name,
      p_student_id, p_student_id_norm, p_student_email, p_original_filename,
      p_storage_path, p_file_size, p_mime_type, p_ip_address, p_user_agent, 'pending',
      coalesce(p_is_late, false), p_deadline_at
    )
    returning * into v_row;
  exception
    when unique_violation then
      raise exception 'DUPLICATE_SUBMISSION' using errcode = 'P0001';
  end;

  if v_old_id is not null then
    update public.submissions set replaced_by = v_row.id where id = v_old_id;
  end if;

  return v_row;
end; $$;

revoke all on function public.create_submission(
  text,text,text,text,text,text,text,text,text,bigint,text,text,text,boolean,boolean,timestamptz
) from public, anon, authenticated;
grant execute on function public.create_submission(
  text,text,text,text,text,text,text,text,text,bigint,text,text,text,boolean,boolean,timestamptz
) to service_role;

-- Make the API pick up the new function signature immediately.
notify pgrst, 'reload schema';
