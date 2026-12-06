-- Shokd initial Supabase schema.
-- Schema foundation only: no production data is imported and the app runtime
-- remains on its existing backend until a separately tested cutover.
-- Legacy stringified JSON values are stored as jsonb after validated parsing.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin new.updated_at = now(); return new; end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'user' check (role in ('admin','user')),
  display_name text,
  games integer not null default 0 check (games >= 0),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  streak integer not null default 0,
  best_streak integer not null default 0,
  credits integer not null default 0 check (credits >= 0),
  default_mode text not null default 'solo' check (default_mode in ('solo','local','online')),
  default_difficulty text not null default 'normal' check (default_difficulty in ('easy','normal','hard')),
  legacy_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.current_user_email()
returns text language sql stable security definer set search_path = ''
as $$ select lower(email) from auth.users where id = auth.uid() $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name'))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert or update of email on auth.users
for each row execute function public.handle_new_user();

create table public.achievement_claims (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  user_email text not null, achievement_id text not null, card_set text not null default 'core',
  crate_opened boolean not null default false, card_id text,
  created_at timestamptz not null default now(), unique (user_email, achievement_id)
);

create table public.card_info (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  card_id text not null unique, name text not null, type text, cost numeric not null default 0,
  amp numeric, cap numeric, bonus numeric, props text[] not null default '{}',
  text text, set text not null default 'core', effect text, amount numeric, short text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.card_properties (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  name text not null unique, text text, behaviour text not null default 'none',
  trigger text, effect text, amount numeric not null default 1, target text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.card_sets (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  key text not null unique, name text not null, blurb text,
  crate_cost numeric not null default 250 check (crate_cost >= 0),
  crate_pulls integer not null default 1 check (crate_pulls > 0),
  is_active boolean not null default true, in_collector_pool boolean not null default false,
  cards jsonb not null default '[]'::jsonb check (jsonb_typeof(cards) = 'array'),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.card_unlocks (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  user_email text not null, card_id text not null, created_at timestamptz not null default now(),
  unique (user_email, card_id)
);

create table public.tournaments (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  name text not null, mode text not null default 'classic'
    check (mode in ('classic','control','teams','assassins','ffa')),
  format text not null default 'single_elimination'
    check (format in ('single_elimination','double_elimination','swiss','round_robin','group_points')),
  group_count integer not null default 4 check (group_count > 0),
  advance_per_group integer not null default 2 check (advance_per_group > 0),
  points_per_kill numeric not null default 1,
  placement_points jsonb not null default '{"1":10,"2":7,"3":5,"4":3,"5":2,"6":1}'::jsonb,
  status text not null default 'draft' check (status in ('draft','open','live','finished')),
  starts_at timestamptz, seats integer not null default 8 check (seats > 1),
  prize_credits numeric not null default 0 check (prize_credits >= 0), notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.matches (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  code text not null unique,
  status text not null default 'waiting' check (status in ('waiting','starting','active','finished')),
  mode text not null default 'duel' check (mode in ('duel','teams','assassins','ffa')),
  variant text not null default 'classic' check (variant in ('classic','control','teams','assassins','ffa')),
  players integer not null default 2 check (players between 2 and 6),
  scenario text not null default 'standard' check (scenario in ('standard','blitz','fortress','overload')),
  map text not null default 'open', seat_colors jsonb not null default '[]'::jsonb,
  host_email text, host_ready boolean not null default false, host_name text, host_deck jsonb,
  guest_email text, guest_ready boolean not null default false, guest_name text, guest_deck jsonb,
  ally_email text, ally_ready boolean not null default false, ally_name text, ally_deck jsonb,
  foe_email text, foe_ready boolean not null default false, foe_name text, foe_deck jsonb,
  p5_email text, p5_ready boolean not null default false, p5_name text, p5_deck jsonb,
  p6_email text, p6_ready boolean not null default false, p6_name text, p6_deck jsonb,
  spectators jsonb not null default '[]'::jsonb check (jsonb_typeof(spectators) = 'array'),
  winner_email text, turn_number integer not null default 1 check (turn_number > 0),
  game_state jsonb not null default '{}'::jsonb,
  tournament_id uuid references public.tournaments(id) on delete set null,
  tournament_result_recorded boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  match_id uuid not null references public.matches(id) on delete cascade,
  author_email text not null, author_name text,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.decks (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  name text not null, owner_email text not null,
  cards jsonb not null default '[]'::jsonb check (jsonb_typeof(cards) = 'array'),
  is_active boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.discord_links (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  user_email text not null unique, code text, discord_id text unique, discord_name text,
  linked boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.friendships (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  user_email text not null, friend_email text not null, friend_name text,
  created_at timestamptz not null default now(),
  unique (user_email, friend_email), check (lower(user_email) <> lower(friend_email))
);

create table public.game_maps (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  key text not null unique, name text not null, blurb text,
  size integer not null default 9, rows integer, cols integer,
  spawns jsonb not null default '[]'::jsonb check (jsonb_typeof(spawns) = 'array'),
  nodes jsonb not null default '[]'::jsonb check (jsonb_typeof(nodes) = 'array'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.lobby_invites (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  from_email text not null, from_name text, to_email text not null,
  match_id uuid references public.matches(id) on delete cascade, match_code text not null,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.match_results (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  player_email text not null, player_name text, opponent_email text, opponent_name text,
  teammate_emails jsonb not null default '[]'::jsonb check (jsonb_typeof(teammate_emails) = 'array'),
  won boolean not null default false,
  mode text not null default 'solo' check (mode in ('solo','local','online')),
  variant text not null default 'classic' check (variant in ('classic','control','teams','assassins','ffa')),
  scenario text not null default 'standard' check (scenario in ('standard','blitz','fortress','overload')),
  difficulty text not null default 'normal' check (difficulty in ('easy','normal','hard')),
  turns integer not null default 0 check (turns >= 0),
  units_destroyed integer not null default 0 check (units_destroyed >= 0),
  created_at timestamptz not null default now()
);

create table public.player_presence (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  user_email text not null unique, display_name text, last_seen timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.site_config (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  key text not null unique, value text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.tournament_entries (
  id uuid primary key default gen_random_uuid(), legacy_id text unique,
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  tournament_name text, user_email text not null, display_name text,
  discord_id text, discord_name text, group_id text, group_name text,
  kills integer not null default 0 check (kills >= 0),
  placement integer not null default 0 check (placement >= 0), points numeric not null default 0,
  processed_matches jsonb not null default '[]'::jsonb check (jsonb_typeof(processed_matches) = 'array'),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (tournament_id, user_email)
);

create index achievement_claims_user_idx on public.achievement_claims (lower(user_email));
create index card_unlocks_user_idx on public.card_unlocks (lower(user_email));
create index decks_owner_idx on public.decks (lower(owner_email));
create index friendships_user_idx on public.friendships (lower(user_email));
create index friendships_friend_idx on public.friendships (lower(friend_email));
create index lobby_invites_recipient_status_idx on public.lobby_invites (lower(to_email), status);
create index matches_status_created_idx on public.matches (status, created_at desc);
create index match_results_player_created_idx on public.match_results (lower(player_email), created_at desc);
create index tournament_entries_tournament_points_idx on public.tournament_entries (tournament_id, points desc);

create or replace function public.can_access_match(target_match_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.matches m
    where m.id = target_match_id and (
      public.is_admin()
      or lower(coalesce(m.host_email,'')) = public.current_user_email()
      or lower(coalesce(m.guest_email,'')) = public.current_user_email()
      or lower(coalesce(m.ally_email,'')) = public.current_user_email()
      or lower(coalesce(m.foe_email,'')) = public.current_user_email()
      or lower(coalesce(m.p5_email,'')) = public.current_user_email()
      or lower(coalesce(m.p6_email,'')) = public.current_user_email()
      or coalesce(m.spectators, '[]'::jsonb) ? public.current_user_email()
    )
  )
$$;

-- Updated timestamps are managed by the database, not trusted to browser clients.
do $$
declare t text;
begin
  foreach t in array array['profiles','card_info','card_properties','card_sets','tournaments',
    'matches','decks','discord_links','game_maps','lobby_invites','player_presence',
    'site_config','tournament_entries'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Enable RLS on every application table.
do $$
declare t text;
begin
  foreach t in array array['profiles','achievement_claims','card_info','card_properties',
    'card_sets','card_unlocks','chat_messages','decks','discord_links','friendships',
    'game_maps','lobby_invites','matches','match_results','player_presence','site_config',
    'tournaments','tournament_entries'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Profile fields containing credits, progression, and role are not client-writable.
create policy "profiles_select_self_or_admin" on public.profiles for select to authenticated
using (id = auth.uid() or public.is_admin());
create policy "profiles_update_self_or_admin" on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());
revoke update on public.profiles from authenticated;
grant update (display_name, default_mode, default_difficulty) on public.profiles to authenticated;

-- Public game catalogue; administrative mutations only.
create policy "card_info_public_read" on public.card_info for select using (true);
create policy "card_info_admin_write" on public.card_info for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "card_properties_public_read" on public.card_properties for select using (true);
create policy "card_properties_admin_write" on public.card_properties for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "card_sets_public_read" on public.card_sets for select using (true);
create policy "card_sets_admin_write" on public.card_sets for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "game_maps_public_read" on public.game_maps for select using (true);
create policy "game_maps_admin_write" on public.game_maps for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "tournaments_public_read" on public.tournaments for select using (true);
create policy "tournaments_admin_write" on public.tournaments for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "site_config_public_read" on public.site_config for select using (true);
create policy "site_config_admin_write" on public.site_config for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Player-owned records.
create policy "achievement_claims_owner_read" on public.achievement_claims for select to authenticated
using (lower(user_email) = public.current_user_email() or public.is_admin());
create policy "achievement_claims_admin_write" on public.achievement_claims for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "card_unlocks_owner_read" on public.card_unlocks for select to authenticated
using (lower(user_email) = public.current_user_email() or public.is_admin());
create policy "card_unlocks_admin_write" on public.card_unlocks for all to authenticated
using (public.is_admin()) with check (public.is_admin());

create policy "decks_owner_access" on public.decks for all to authenticated
using (lower(owner_email) = public.current_user_email() or public.is_admin())
with check (lower(owner_email) = public.current_user_email() or public.is_admin());
create policy "discord_links_owner_read" on public.discord_links for select to authenticated
using (lower(user_email) = public.current_user_email() or public.is_admin());
create policy "discord_links_admin_write" on public.discord_links for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "friendships_owner_access" on public.friendships for all to authenticated
using (lower(user_email) = public.current_user_email() or public.is_admin())
with check (lower(user_email) = public.current_user_email() or public.is_admin());

-- Presence is visible to signed-in players; each player can only write their own row.
create policy "presence_authenticated_read" on public.player_presence for select to authenticated using (true);
create policy "presence_owner_insert" on public.player_presence for insert to authenticated
with check (lower(user_email) = public.current_user_email());
create policy "presence_owner_update" on public.player_presence for update to authenticated
using (lower(user_email) = public.current_user_email()) with check (lower(user_email) = public.current_user_email());
create policy "presence_owner_delete" on public.player_presence for delete to authenticated
using (lower(user_email) = public.current_user_email());

-- Lobby invitations are visible only to their sender, recipient, or an administrator.
create policy "lobby_invites_parties_read" on public.lobby_invites for select to authenticated
using (lower(from_email) = public.current_user_email() or lower(to_email) = public.current_user_email() or public.is_admin());
revoke insert on public.lobby_invites from authenticated;
grant insert (from_email, from_name, to_email, match_id, match_code) on public.lobby_invites to authenticated;
create policy "lobby_invites_sender_create" on public.lobby_invites for insert to authenticated
with check (lower(from_email) = public.current_user_email() and status = 'pending');
create policy "lobby_invites_admin_write" on public.lobby_invites for all to authenticated
using (public.is_admin()) with check (public.is_admin());
-- Accept/decline/cancel transitions will be handled by a validated Edge Function.

-- Match state and results are server-authoritative. Clients can create a lobby,
-- read matches they participate in, and read/append match chat. Edge Functions
-- will own seat changes, turns, results, credits, and tournament progression.
create policy "matches_participant_read" on public.matches for select to authenticated
using (public.can_access_match(id));
revoke insert on public.matches from authenticated;
grant insert (code, mode, variant, players, scenario, map, host_email, host_name, host_deck)
on public.matches to authenticated;
create policy "matches_host_create" on public.matches for insert to authenticated
with check (lower(host_email) = public.current_user_email() and status = 'waiting'
  and host_ready = false and winner_email is null and tournament_result_recorded = false);
create policy "matches_admin_mutate" on public.matches for update to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "matches_admin_delete" on public.matches for delete to authenticated using (public.is_admin());

create policy "chat_match_participant_read" on public.chat_messages for select to authenticated
using (public.can_access_match(match_id));
create policy "chat_match_author_insert" on public.chat_messages for insert to authenticated
with check (lower(author_email) = public.current_user_email() and public.can_access_match(match_id));
create policy "chat_admin_delete" on public.chat_messages for delete to authenticated using (public.is_admin());

create policy "match_results_owner_read" on public.match_results for select to authenticated
using (lower(player_email) = public.current_user_email() or public.is_admin());
create policy "match_results_admin_write" on public.match_results for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Tournament entrants can view their own entry and register themselves. Scoring is server/admin controlled.
create policy "tournament_entries_owner_read" on public.tournament_entries for select to authenticated
using (lower(user_email) = public.current_user_email() or public.is_admin());
revoke insert on public.tournament_entries from authenticated;
grant insert (tournament_id, user_email, display_name) on public.tournament_entries to authenticated;
create policy "tournament_entries_self_register" on public.tournament_entries for insert to authenticated
with check (lower(user_email) = public.current_user_email()
  and exists (select 1 from public.tournaments t where t.id = tournament_id and t.status = 'open'));
create policy "tournament_entries_admin_update" on public.tournament_entries for update to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy "tournament_entries_owner_delete" on public.tournament_entries for delete to authenticated
using (lower(user_email) = public.current_user_email() or public.is_admin());

