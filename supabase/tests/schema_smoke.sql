-- Run after applying migrations to a local Supabase database.
do $$
declare
  expected text[] := array[
    'profiles','achievement_claims','card_info','card_properties','card_sets',
    'card_unlocks','chat_messages','decks','discord_links','friendships','game_maps',
    'lobby_invites','matches','match_results','player_presence','site_config',
    'tournaments','tournament_entries'
  ];
  missing text[];
  rls_disabled text[];
  v_tournament_id uuid;
  v_match_id uuid;
  v_result jsonb;
  rejected boolean := false;
  unauthorized boolean := false;
begin
  select array_agg(t) into missing
  from unnest(expected) as t
  where to_regclass('public.' || t) is null;

  if missing is not null then
    raise exception 'Missing Shokd tables: %', array_to_string(missing, ', ');
  end if;

  select array_agg(t) into rls_disabled
  from unnest(expected) as t
  join pg_class c on c.oid = to_regclass('public.' || t)
  where not c.relrowsecurity;

  if rls_disabled is not null then
    raise exception 'RLS is not enabled on: %', array_to_string(rls_disabled, ', ');
  end if;

  -- Verify UUID ownership migration structure and policy boundaries. These
  -- checks deliberately inspect the installed catalog rather than trusting
  -- migration application alone.
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'card_unlocks'
      and column_name = 'owner_id' and data_type = 'uuid'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'achievement_claims'
      and column_name = 'owner_id' and data_type = 'uuid'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'player_presence'
      and column_name = 'owner_id' and data_type = 'uuid'
  ) then
    raise exception 'Progression and presence tables must have UUID owner_id columns';
  end if;

  if to_regclass('public.card_unlocks_owner_id_created_idx') is null
     or to_regclass('public.achievement_claims_owner_id_created_idx') is null
     or to_regclass('public.player_presence_owner_id_unique') is null then
    raise exception 'UUID ownership indexes are missing';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'card_unlocks'
      and policyname = 'card_unlocks_owner_read' and cmd = 'SELECT'
      and qual ilike '%owner_id%' and qual ilike '%auth.uid%'
      and qual ilike '%private.is_admin%'
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'achievement_claims'
      and policyname = 'achievement_claims_owner_read' and cmd = 'SELECT'
      and qual ilike '%owner_id%' and qual ilike '%auth.uid%'
      and qual ilike '%private.is_admin%'
  ) then
    raise exception 'Progression reads must be UUID-scoped with admin access';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename in ('card_unlocks', 'achievement_claims')
      and cmd in ('INSERT', 'UPDATE', 'DELETE')
      and (
        (qual is not null and qual not ilike '%private.is_admin%')
        or (with_check is not null and with_check not ilike '%private.is_admin%')
      )
  ) then
    raise exception 'Player progression writes must remain admin/server controlled';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'player_presence'
      and policyname = 'presence_owner_insert' and cmd = 'INSERT'
      and with_check ilike '%owner_id%' and with_check ilike '%auth.uid%'
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'player_presence'
      and policyname = 'presence_owner_update' and cmd = 'UPDATE'
      and qual ilike '%owner_id%' and qual ilike '%auth.uid%'
      and with_check ilike '%owner_id%' and with_check ilike '%auth.uid%'
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'player_presence'
      and policyname = 'presence_owner_delete' and cmd = 'DELETE'
      and qual ilike '%owner_id%' and qual ilike '%auth.uid%'
  ) then
    raise exception 'Presence writes must be restricted to the matching Auth UUID';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'player_presence'
      and policyname = 'presence_authenticated_read' and cmd = 'SELECT'
      and qual = 'true'
  ) then
    raise exception 'Authenticated players must retain presence reads';
  end if;
  if not has_table_privilege('authenticated', 'public.profiles', 'SELECT') then
    raise exception 'authenticated must be able to query profiles; RLS scopes visible rows';
  end if;
  if not has_table_privilege('service_role', 'public.profiles', 'SELECT') then
    raise exception 'service_role must be able to query profiles for admin account operations';
  end if;
  if has_table_privilege('anon', 'public.profiles', 'SELECT') then
    raise exception 'anon must not read profiles';
  end if;
  if has_table_privilege('anon', 'public.matches', 'SELECT')
     or has_table_privilege('authenticated', 'public.matches', 'SELECT') then
    raise exception 'Raw matches rows must not be selectable by browser roles because game_state contains hidden cards';
  end if;
  if not has_table_privilege('service_role', 'public.matches', 'SELECT') then
    raise exception 'service_role must retain access to matches';
  end if;
  if has_function_privilege('anon', 'public.start_online_duel(uuid,uuid,jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.start_online_duel(uuid,uuid,jsonb)', 'EXECUTE')
     or has_function_privilege('anon', 'public.commit_online_duel_action(uuid,uuid,integer,jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.commit_online_duel_action(uuid,uuid,integer,jsonb)', 'EXECUTE') then
    raise exception 'Browser roles must not execute privileged online duel RPCs';
  end if;
  if not has_function_privilege('service_role', 'public.start_online_duel(uuid,uuid,jsonb)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.commit_online_duel_action(uuid,uuid,integer,jsonb)', 'EXECUTE') then
    raise exception 'service_role must execute the online duel RPCs';
  end if;
  if has_function_privilege('anon', 'public.record_online_duel_result(uuid,uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.record_online_duel_result(uuid,uuid)', 'EXECUTE')
     or has_function_privilege('service_role', 'private.record_online_duel_result_unchecked(uuid,uuid)', 'EXECUTE') then
    raise exception 'Only the guarded public result wrapper may be executed by service_role';
  end if;
  if not has_function_privilege('service_role', 'public.record_online_duel_result(uuid,uuid)', 'EXECUTE') then
    raise exception 'service_role must execute the guarded online result wrapper';
  end if;
  if has_function_privilege('anon', 'public.admin_adjust_credits(uuid,integer)', 'EXECUTE') then
    raise exception 'anon must not execute admin_adjust_credits';
  end if;
  if has_function_privilege('authenticated', 'public.admin_adjust_credits(uuid,integer)', 'EXECUTE') then
    raise exception 'authenticated must not execute admin_adjust_credits directly';
  end if;
  if not has_function_privilege('service_role', 'public.admin_adjust_credits(uuid,integer)', 'EXECUTE') then
    raise exception 'service_role must execute admin_adjust_credits';
  end if;
  if has_function_privilege('anon', 'public.claim_achievement_reward(text,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.purchase_player_pack(text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.open_player_crate(uuid)', 'EXECUTE') then
    raise exception 'anon must not execute player wallet RPCs';
  end if;
  if not has_function_privilege('authenticated', 'public.claim_achievement_reward(text,text)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.purchase_player_pack(text)', 'EXECUTE')
     or not has_function_privilege('authenticated', 'public.open_player_crate(uuid)', 'EXECUTE') then
    raise exception 'authenticated must execute player wallet RPCs';
  end if;
  if has_function_privilege('anon', 'public.record_tournament_result(text,text)', 'EXECUTE') then
    raise exception 'anon must not execute record_tournament_result';
  end if;
  if has_function_privilege('authenticated', 'public.record_tournament_result(text,text)', 'EXECUTE') then
    raise exception 'authenticated must not execute record_tournament_result directly';
  end if;
  if not has_function_privilege('service_role', 'public.record_tournament_result(text,text)', 'EXECUTE') then
    raise exception 'service_role must execute record_tournament_result';
  end if;

  -- Exercise rollback, scoring, idempotency, and participant authorization.
  insert into public.tournaments (name, format, points_per_kill)
  values ('Schema smoke tournament', 'group_points', 1)
  returning id into v_tournament_id;

  insert into public.matches (
    legacy_id, code, status, mode, host_email, guest_email, winner_email,
    tournament_id, game_state
  ) values (
    'schema-smoke-tournament-match', 'SMOKE-TOURNAMENT', 'finished', 'ffa',
    'smoke-a@example.test', 'smoke-b@example.test', 'smoke-a@example.test',
    v_tournament_id,
    '{"winner":"player","tournamentStats":{"kills":{"player":2,"bot":1},"placement":{"player":1,"bot":2}}}'::jsonb
  ) returning id into v_match_id;

  insert into public.tournament_entries (tournament_id, user_email, group_id)
  values
    (v_tournament_id, 'smoke-a@example.test', 'group-a'),
    (v_tournament_id, 'smoke-b@example.test', 'group-b');

  begin
    perform public.record_tournament_result('schema-smoke-tournament-match', 'smoke-a@example.test');
  exception when sqlstate 'P0001' then
    rejected := true;
  end;
  if not rejected then
    raise exception 'Tournament result RPC must reject cross-group matches';
  end if;
  if (select tournament_result_recorded from public.matches where id = v_match_id)
     or exists (select 1 from public.tournament_entries where tournament_id = v_tournament_id and points <> 0) then
    raise exception 'Rejected tournament scoring must not partially update entries or the match';
  end if;

  update public.tournament_entries set group_id = 'group-a'
  where tournament_id = v_tournament_id and lower(user_email) = 'smoke-b@example.test';

  v_result := public.record_tournament_result('schema-smoke-tournament-match', 'smoke-a@example.test');
  if v_result->>'recorded' <> 'true' or v_result ? 'duplicate' then
    raise exception 'Tournament result RPC did not return a first-time scoring result: %', v_result;
  end if;
  if not exists (
    select 1 from public.tournament_entries
    where tournament_id = v_tournament_id and lower(user_email) = 'smoke-a@example.test'
      and kills = 2 and placement = 1 and points = 12
      and processed_matches ? 'schema-smoke-tournament-match'
  ) then
    raise exception 'Winner tournament entry was not scored correctly';
  end if;
  if not exists (
    select 1 from public.tournament_entries
    where tournament_id = v_tournament_id and lower(user_email) = 'smoke-b@example.test'
      and kills = 1 and placement = 2 and points = 8
      and processed_matches ? 'schema-smoke-tournament-match'
  ) then
    raise exception 'Runner-up tournament entry was not scored correctly';
  end if;

  v_result := public.record_tournament_result('schema-smoke-tournament-match', 'smoke-a@example.test');
  if v_result->>'duplicate' <> 'true' then
    raise exception 'Tournament result RPC must report duplicate submissions';
  end if;

  begin
    perform public.record_tournament_result('schema-smoke-tournament-match', 'outsider@example.test');
  exception when insufficient_privilege then
    unauthorized := true;
  end;
  if not unauthorized then
    raise exception 'Tournament result RPC must reject non-participants';
  end if;

  delete from public.matches where id = v_match_id;
  delete from public.tournaments where id = v_tournament_id;
end $$;


-- The player-result v2 RPC keeps the existing result contract while adding
-- custom-map identity for the achievement system.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'match_results'
      and column_name = 'map_id' and data_type = 'text'
  ) then
    raise exception 'match_results.map_id must exist as text';
  end if;

  if to_regprocedure('public.record_authenticated_match_result_v2(text,text,jsonb,integer,boolean,text,text,text,integer,text,text)') is null then
    raise exception 'Map-aware authenticated match result RPC is missing';
  end if;

  if not has_function_privilege('authenticated', 'public.record_authenticated_match_result_v2(text,text,jsonb,integer,boolean,text,text,text,integer,text,text)', 'EXECUTE') then
    raise exception 'authenticated must execute the map-aware result RPC';
  end if;

  if has_function_privilege('anon', 'public.record_authenticated_match_result_v2(text,text,jsonb,integer,boolean,text,text,text,integer,text,text)', 'EXECUTE') then
    raise exception 'anon must not execute the map-aware result RPC';
  end if;
end $$;


-- Multi-mode match RPCs must expose only authenticated, privacy-aware reads and
-- keep result writes behind the service-role Edge Function.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'matches'
      and column_name = 'size' and data_type = 'integer'
  ) then
    raise exception 'matches.size must exist for multi-mode lobbies';
  end if;

  if position('tournament_id' in pg_get_functiondef('private.match_lobby_preview(public.matches)'::regprocedure)) = 0 then
    raise exception 'Safe lobby previews must include tournament association';
  end if;

  if to_regprocedure('public.get_authenticated_match_state(uuid)') is null then
    raise exception 'Authenticated multi-mode match state RPC is missing';
  end if;
  if not has_function_privilege('authenticated', 'public.get_authenticated_match_state(uuid)', 'EXECUTE') then
    raise exception 'authenticated must execute the match state projection RPC';
  end if;
  if has_function_privilege('anon', 'public.get_authenticated_match_state(uuid)', 'EXECUTE') then
    raise exception 'anon must not execute the match state projection RPC';
  end if;

  if to_regprocedure('public.record_online_multimode_match_result(uuid,uuid)') is null then
    raise exception 'Multi-mode match result RPC is missing';
  end if;
  if not has_function_privilege('service_role', 'public.record_online_multimode_match_result(uuid,uuid)', 'EXECUTE') then
    raise exception 'service_role must execute the multi-mode result RPC';
  end if;
  if has_function_privilege('authenticated', 'public.record_online_multimode_match_result(uuid,uuid)', 'EXECUTE') then
    raise exception 'authenticated must not execute the privileged multi-mode result RPC';
  end if;
  if has_function_privilege('anon', 'public.record_online_multimode_match_result(uuid,uuid)', 'EXECUTE') then
    raise exception 'anon must not execute the privileged multi-mode result RPC';
  end if;


  if has_function_privilege('authenticated', 'public.create_authenticated_match_lobby(text,text,text,integer,text,text,integer,text,jsonb,jsonb,uuid)', 'EXECUTE') then
    raise exception 'authenticated must not execute raw match mutation RPCs';
  end if;
  if not has_function_privilege('authenticated', 'public.create_authenticated_match_lobby_safe(text,text,text,integer,text,text,integer,text,jsonb,jsonb,uuid)', 'EXECUTE') then
    raise exception 'authenticated must execute the safe match creation wrapper';
  end if;
  if not has_function_privilege('authenticated', 'public.submit_authenticated_match_state_safe(uuid,bigint,jsonb)', 'EXECUTE') then
    raise exception 'authenticated must execute the safe match state submission wrapper';
  end if;
end $$;
