-- Gmail OAuth state and encrypted refresh-token storage.
-- Only the server-side service_role may call the narrowly-scoped RPC functions.
create schema if not exists private;

create table if not exists private.snapreply_gmail_oauth_states (
  nonce_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table private.snapreply_gmail_oauth_states enable row level security;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;
revoke all on table private.snapreply_gmail_oauth_states from public, anon, authenticated, service_role;
grant select, insert, delete on table private.snapreply_gmail_oauth_states to service_role;

create table if not exists private.snapreply_gmail_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  encrypted_refresh_token text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table private.snapreply_gmail_connections enable row level security;
revoke all on table private.snapreply_gmail_connections from public, anon, authenticated, service_role;
grant select, insert, update, delete on table private.snapreply_gmail_connections to service_role;

create or replace function public.snapreply_gmail_create_state(
  p_user_id uuid, p_nonce_hash text, p_expires_at timestamptz
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' or p_user_id is null or length(p_nonce_hash) <> 64 then
    raise exception 'not authorized';
  end if;
  delete from private.snapreply_gmail_oauth_states where expires_at < now();
  insert into private.snapreply_gmail_oauth_states(nonce_hash, user_id, expires_at)
  values (p_nonce_hash, p_user_id, p_expires_at);
end;
$$;

create or replace function public.snapreply_gmail_consume_state(p_nonce_hash text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then raise exception 'not authorized'; end if;
  delete from private.snapreply_gmail_oauth_states
  where nonce_hash = p_nonce_hash and expires_at > now()
  returning user_id into v_user_id;
  return v_user_id;
end;
$$;

create or replace function public.snapreply_gmail_save_connection(
  p_user_id uuid, p_email text, p_encrypted_refresh_token text
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' or p_user_id is null
     or p_email is null or length(p_email) > 254
     or p_encrypted_refresh_token is null or length(p_encrypted_refresh_token) > 10000 then
    raise exception 'not authorized or invalid connection';
  end if;
  insert into private.snapreply_gmail_connections(user_id, email, encrypted_refresh_token)
  values (p_user_id, lower(p_email), p_encrypted_refresh_token)
  on conflict (user_id) do update
    set email = excluded.email,
        encrypted_refresh_token = excluded.encrypted_refresh_token,
        updated_at = now();
end;
$$;

create or replace function public.snapreply_gmail_get_connection(p_user_id uuid)
returns table(email text, encrypted_refresh_token text)
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' or p_user_id is null then
    raise exception 'not authorized';
  end if;
  return query
    select c.email, c.encrypted_refresh_token
    from private.snapreply_gmail_connections c
    where c.user_id = p_user_id;
end;
$$;

revoke all on function public.snapreply_gmail_create_state(uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.snapreply_gmail_consume_state(text) from public, anon, authenticated;
revoke all on function public.snapreply_gmail_save_connection(uuid, text, text) from public, anon, authenticated;
revoke all on function public.snapreply_gmail_get_connection(uuid) from public, anon, authenticated;
grant execute on function public.snapreply_gmail_create_state(uuid, text, timestamptz) to service_role;
grant execute on function public.snapreply_gmail_consume_state(text) to service_role;
grant execute on function public.snapreply_gmail_save_connection(uuid, text, text) to service_role;
grant execute on function public.snapreply_gmail_get_connection(uuid) to service_role;
