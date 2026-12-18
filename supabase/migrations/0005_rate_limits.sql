-- 0005: shared rate limiting.
--
-- The app runs on several serverless instances at once, so an in-memory
-- counter is not enough. This table + function give one atomic counter per key
-- (e.g. per IP address, per student ID) that every instance shares.
-- Only the service role can use them.

create table if not exists public.rate_limits (
  key          text primary key,
  window_start timestamptz not null default now(),
  hits         integer     not null default 0
);

alter table public.rate_limits enable row level security;   -- no policies: API roles get nothing
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

create or replace function public.hit_rate_limit(
  p_key            text,
  p_max            integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window interval := make_interval(secs => p_window_seconds);
  v_row    public.rate_limits;
begin
  insert into public.rate_limits as rl (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    hits         = case when rl.window_start <= now() - v_window then 1 else rl.hits + 1 end,
    window_start = case when rl.window_start <= now() - v_window then now() else rl.window_start end
  returning * into v_row;

  -- Occasional housekeeping so the table stays small.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  allowed     := v_row.hits <= p_max;
  retry_after := greatest(0, ceil(extract(epoch from (v_row.window_start + v_window - now())))::integer);
  return next;
end;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

notify pgrst, 'reload schema';
