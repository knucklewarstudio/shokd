-- One usage record per player per completed match; abandoned matches never write a row.
create table if not exists public.player_match_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  match_id uuid not null,
  deck_cards jsonb not null default '[]'::jsonb check (jsonb_typeof(deck_cards) = 'array'),
  card_counts jsonb not null default '{}'::jsonb check (jsonb_typeof(card_counts) = 'object'),
  mode text not null default 'solo',
  created_at timestamptz not null default now(),
  primary key (user_id, match_id)
);
alter table public.player_match_usage enable row level security;
grant select, insert on public.player_match_usage to authenticated;
grant select on public.player_match_usage to service_role;
create policy "players_read_own_match_usage" on public.player_match_usage for select to authenticated using (user_id = (select auth.uid()));
create policy "players_record_own_match_usage" on public.player_match_usage for insert to authenticated with check (user_id = (select auth.uid()));
create policy "admins_read_all_match_usage" on public.player_match_usage for select to authenticated using (private.is_admin());
create index player_match_usage_created_idx on public.player_match_usage (created_at desc);
create index player_match_usage_user_idx on public.player_match_usage (user_id, created_at desc);
