-- SnapReply AI: private, service-role-only daily usage counter.
-- Apply this migration only to the dedicated SnapReply Supabase project.
-- The quota RPC runs as service_role (SECURITY INVOKER); only that role can
-- access the private table or execute the RPC.

create schema if not exists private;

create table if not exists private.snapreply_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default (now() at time zone 'utc')::date,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, usage_date)
);

alter table private.snapreply_daily_usage enable row level security;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;
revoke all on table private.snapreply_daily_usage from public, anon, authenticated;
grant select, insert, update, delete on table private.snapreply_daily_usage to service_role;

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
begin
  if p_user_id is null or p_daily_limit is null or p_daily_limit < 1 or p_daily_limit > 1000 then
    return false;
  end if;

  insert into private.snapreply_daily_usage (user_id, usage_date, request_count)
  values (p_user_id, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, usage_date)
  do update
    set request_count = private.snapreply_daily_usage.request_count + 1
    where private.snapreply_daily_usage.request_count < p_daily_limit
  returning request_count into v_count;

  return v_count is not null;
end;
$$;

revoke all on function public.consume_snapreply_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_snapreply_quota(uuid, integer) to service_role;
