-- Opt-in anonymous telemetry of `hashquiz dev` (HASHQUIZ_TELEMETRY=1): counters only, see
-- packages/server/src/telemetry.ts. No id, IP, deck or player data; anon can insert, never read.

create table public.telemetry_pings (
  id bigserial primary key,
  event text not null check (event in ('start', 'periodic', 'stop')),
  version text not null check (char_length(version) <= 50),
  runtime text not null check (runtime in ('npm', 'docker', 'source')),
  os text not null check (char_length(os) <= 20),
  live_sessions int not null default 0 check (live_sessions between 0 and 100000),
  solo_sessions int not null default 0 check (solo_sessions between 0 and 100000),
  unique_players int not null default 0 check (unique_players between 0 and 100000),
  created_at timestamptz not null default now()
);

alter table public.telemetry_pings enable row level security;

create policy "anyone can send a telemetry ping" on public.telemetry_pings
  for insert to anon, authenticated with check (true);

revoke all on public.telemetry_pings from anon, authenticated;
grant insert on public.telemetry_pings to anon, authenticated;
grant usage on sequence public.telemetry_pings_id_seq to anon, authenticated;
