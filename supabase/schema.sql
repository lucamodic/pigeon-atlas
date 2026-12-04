create table if not exists public.pigeon_sightings (
  id uuid primary key,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy double precision not null check (accuracy between 0 and 100000),
  pigeon_count integer not null check (pigeon_count between 1 and 100000),
  notes text not null default '' check (char_length(notes) <= 500),
  observed_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists pigeon_sightings_observed_idx on public.pigeon_sightings (observed_at desc, id desc);
alter table public.pigeon_sightings enable row level security;
revoke all on public.pigeon_sightings from public, anon, authenticated;
grant select, insert, update, delete on public.pigeon_sightings to service_role;
create table if not exists public.pigeon_login_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  attempts integer not null default 1
);
alter table public.pigeon_login_limits enable row level security;
revoke all on public.pigeon_login_limits from public, anon, authenticated;
grant select, insert, update, delete on public.pigeon_login_limits to service_role;
create or replace function public.pigeon_login_attempt(p_key text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  delete from public.pigeon_login_limits where window_start < now() - interval '1 day';
  insert into public.pigeon_login_limits as limits (key, window_start, attempts)
  values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when limits.window_start <= now() - interval '15 minutes' then now() else limits.window_start end,
    attempts = case when limits.window_start <= now() - interval '15 minutes' then 1 else least(limits.attempts + 1, 11) end
  returning attempts into n;
  return n <= 10;
end;
$$;
revoke all on function public.pigeon_login_attempt(text) from public, anon, authenticated;
grant execute on function public.pigeon_login_attempt(text) to service_role;
