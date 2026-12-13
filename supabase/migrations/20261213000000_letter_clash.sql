-- LETTER CLASH schema
--
-- Two tables:
--   lc_games         Authoritative game state, INCLUDING secret letters and
--                    per-player session data. RLS is enabled with NO policies,
--                    so the anon / authenticated roles can never read it.
--                    Only the server (service role) touches it.
--   lc_rooms_public  A sanitised projection of each game (no secrets) that
--                    browsers may read and subscribe to through Supabase
--                    Realtime. Browsers cannot write to it.
--
-- All writes go through the two SECURITY DEFINER functions below, which are
-- only executable by the service role. lc_save_game uses optimistic
-- concurrency (expected version) so concurrent requests (e.g. two players
-- submitting a word at the same moment) can never both "win".

create table if not exists public.lc_games (
  code        text primary key,
  version     integer     not null default 1,
  state       jsonb       not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.lc_games enable row level security;
revoke all on table public.lc_games from anon, authenticated;
-- Newer Supabase projects don't grant table access to service_role by default.
grant select, insert, update, delete on table public.lc_games to service_role;

create table if not exists public.lc_rooms_public (
  code        text primary key references public.lc_games (code) on delete cascade,
  version     integer     not null,
  state       jsonb       not null,
  updated_at  timestamptz not null default now()
);

alter table public.lc_rooms_public enable row level security;
revoke all on table public.lc_rooms_public from anon, authenticated;
grant select on table public.lc_rooms_public to anon, authenticated;
grant select, insert, update, delete on table public.lc_rooms_public to service_role;

drop policy if exists "Public room state is readable" on public.lc_rooms_public;
create policy "Public room state is readable"
  on public.lc_rooms_public for select
  to anon, authenticated
  using (true);

-- Realtime: broadcast changes of the public projection only.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'lc_rooms_public'
    ) then
      alter publication supabase_realtime add table public.lc_rooms_public;
    end if;
  end if;
end $$;

-- Create a game. Returns false if the room code is already taken.
create or replace function public.lc_create_game(p_code text, p_state jsonb, p_public jsonb)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.lc_games (code, version, state) values (p_code, 1, p_state);
  insert into public.lc_rooms_public (code, version, state) values (p_code, 1, p_public);
  return true;
exception when unique_violation then
  return false;
end;
$$;

-- Save a game if (and only if) nobody else saved it since we read it.
-- Returns the new version, or NULL on a version conflict (caller retries).
-- p_public may be NULL when the public projection did not change
-- (e.g. a heartbeat), which avoids needless Realtime traffic.
create or replace function public.lc_save_game(
  p_code text, p_expected integer, p_state jsonb, p_public jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v integer;
begin
  update public.lc_games
     set state = p_state, version = version + 1, updated_at = now()
   where code = p_code and version = p_expected
  returning version into v;

  if v is null then
    return null;
  end if;

  if p_public is not null then
    insert into public.lc_rooms_public (code, version, state, updated_at)
    values (p_code, v, p_public, now())
    on conflict (code) do update
      set version = excluded.version, state = excluded.state, updated_at = now();
  end if;

  return v;
end;
$$;

-- Housekeeping: delete rooms that have been idle for a while.
-- Schedule it with pg_cron if you like:
--   select cron.schedule('lc-cleanup', '0 * * * *', $$select public.lc_cleanup_stale(24)$$);
create or replace function public.lc_cleanup_stale(p_hours integer default 24)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  delete from public.lc_games where updated_at < now() - make_interval(hours => p_hours);
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.lc_create_game(text, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.lc_save_game(text, integer, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.lc_cleanup_stale(integer) from public, anon, authenticated;
grant execute on function public.lc_create_game(text, jsonb, jsonb) to service_role;
grant execute on function public.lc_save_game(text, integer, jsonb, jsonb) to service_role;
grant execute on function public.lc_cleanup_stale(integer) to service_role;
