-- SnapReply AI: persistent per-user daily request quota.
-- Apply this migration to the dedicated SnapReply Supabase project.
-- Do not run it against the FilmForge project unless you explicitly choose to share them.

create table if not exists public.snapreply_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default (timezone('utc', now()))::date,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, usage_date)
);

alter table public.snapreply_daily_usage enable row level security;

revoke all on table public.snapreply_daily_usage from anon, authenticated;
grant select, insert, update, delete on table public.snapreply_daily_usage to service_role;

create or replace function public.consume_snapreply_quota(
  p_user_id uuid,
  p_daily_limit integer default 20
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
  v_today date := (timezone('utc', now()))::date;
begin
  if p_user_id is null or p_daily_limit is null or p_daily_limit < 1 or p_daily_limit > 1000 then
    return false;
  end if;

  insert into public.snapreply_daily_usage (user_id, usage_date, request_count)
  values (p_user_id, v_today, 1)
  on conflict (user_id, usage_date)
  do update
    set request_count = public.snapreply_daily_usage.request_count + 1
    where public.snapreply_daily_usage.request_count < p_daily_limit
  returning request_count into v_count;

  return v_count is not null;
end;
$$;

revoke all on function public.consume_snapreply_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_snapreply_quota(uuid, integer) to service_role;
