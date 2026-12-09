create table if not exists public.player_field_match_stats (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  match_id uuid not null,
  units_deployed integer not null default 0 check (units_deployed >= 0),
  units_overloaded integer not null default 0 check (units_overloaded >= 0),
  turns integer not null default 0 check (turns >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, match_id)
);

alter table public.player_field_match_stats enable row level security;

create policy "Players can read their own field match stats"
  on public.player_field_match_stats for select
  to authenticated using ((select auth.uid()) = user_id);

create policy "Players can record their own field match stats"
  on public.player_field_match_stats for insert
  to authenticated with check ((select auth.uid()) = user_id);

grant select, insert on public.player_field_match_stats to authenticated;
grant usage, select on sequence public.player_field_match_stats_id_seq to authenticated;
