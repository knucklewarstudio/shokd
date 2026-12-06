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
  if has_function_privilege('anon', 'public.admin_adjust_credits(uuid,integer)', 'EXECUTE') then
    raise exception 'anon must not execute admin_adjust_credits';
  end if;
  if has_function_privilege('authenticated', 'public.admin_adjust_credits(uuid,integer)', 'EXECUTE') then
    raise exception 'authenticated must not execute admin_adjust_credits directly';
  end if;
  if not has_function_privilege('service_role', 'public.admin_adjust_credits(uuid,integer)', 'EXECUTE') then
    raise exception 'service_role must execute admin_adjust_credits';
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
end $$;
