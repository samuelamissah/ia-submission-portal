-- =============================================================================
-- 0004 — Resubmission: a student may replace their own earlier submission
--
-- A student who submits again for the same course and ticks "replace my
-- earlier submission" gets a new submission (new reference). The earlier one
-- is kept for the record but marked status = 'replaced' and linked to the new
-- one via replaced_by. Downloads, exports and statistics ignore replaced rows.
--
-- The old rule "one submission per student per course" becomes "one ACTIVE
-- submission per student per course".
--
-- Safe to run more than once.
-- =============================================================================

alter table public.submissions
  add column if not exists replaced_by uuid references public.submissions(id) on delete set null,
  add column if not exists replaced_at timestamptz;

alter table public.submissions drop constraint if exists submissions_status_chk;
alter table public.submissions
  add constraint submissions_status_chk check (status in ('received', 'withdrawn', 'replaced'));

alter table public.submissions drop constraint if exists submissions_student_course_unique;
create unique index if not exists submissions_active_student_course_uidx
  on public.submissions (student_id_normalized, course)
  where status = 'received';

create index if not exists submissions_status_idx on public.submissions (status);

-- Replace create_submission with a version that can supersede the active row.
drop function if exists public.create_submission(
  text,text,text,text,text,text,text,text,text,bigint,text,text,text
);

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
  p_replace           boolean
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
  v_open   boolean;
begin
  -- Respect the global submissions switch (defaults to open if unset).
  select coalesce((value)::text::boolean, true)
    into v_open
    from public.system_settings where key = 'submissions_open';
  if v_open is false then
    raise exception 'SUBMISSIONS_CLOSED' using errcode = 'P0002';
  end if;

  -- Lock the student's current submission for this course, if any.
  select id into v_old_id
    from public.submissions
   where student_id_normalized = p_student_id_norm
     and course = p_course
     and status = 'received'
   for update;

  if v_old_id is not null and not coalesce(p_replace, false) then
    raise exception 'DUPLICATE_SUBMISSION' using errcode = 'P0001';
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

  if v_old_id is not null then
    update public.submissions set replaced_by = v_row.id where id = v_old_id;
  end if;

  return v_row;
end; $$;

revoke all on function public.create_submission(
  text,text,text,text,text,text,text,text,text,bigint,text,text,text,boolean
) from public, anon, authenticated;
grant execute on function public.create_submission(
  text,text,text,text,text,text,text,text,text,bigint,text,text,text,boolean
) to service_role;

-- Make the API pick up the new function signature immediately.
notify pgrst, 'reload schema';
