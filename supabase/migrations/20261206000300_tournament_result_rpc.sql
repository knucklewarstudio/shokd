-- Atomically score a completed group-points FFA tournament match.
-- The service-role-only RPC is called by an Edge Function after verifying
-- the caller's Supabase access token.

create or replace function public.record_tournament_result(
  p_match_id text,
  p_user_email text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_tournament public.tournaments%rowtype;
  v_participants jsonb;
  v_participant jsonb;
  v_emails text[];
  v_email text;
  v_side text;
  v_winner_side text;
  v_winner_email text;
  v_stats jsonb;
  v_kills_raw text;
  v_placement_raw text;
  v_kills integer;
  v_placement integer;
  v_placement_points numeric;
  v_points_per_kill numeric;
  v_gained numeric;
  v_numeric numeric;
  v_results jsonb := '[]'::jsonb;
  v_entry public.tournament_entries%rowtype;
  v_entry_count integer;
  v_group_count integer;
  v_match_key text;
begin
  if nullif(btrim(coalesce(p_match_id, '')), '') is null then
    raise exception using errcode = '22023', message = 'MATCH_ID_REQUIRED';
  end if;
  if nullif(btrim(coalesce(p_user_email, '')), '') is null then
    raise exception using errcode = '22023', message = 'CALLER_EMAIL_REQUIRED';
  end if;

  select * into v_match
  from public.matches m
  where m.id::text = btrim(p_match_id) or m.legacy_id = btrim(p_match_id)
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_NOT_FOUND';
  end if;
  if v_match.tournament_id is null then
    return jsonb_build_object('recorded', false, 'reason', 'not_a_tournament_match');
  end if;

  select jsonb_agg(jsonb_build_object('side', seats.side, 'email', lower(btrim(seats.email))))
    into v_participants
  from (values
    ('player', v_match.host_email),
    ('bot', v_match.guest_email),
    ('ally', v_match.ally_email),
    ('foe', v_match.foe_email),
    ('p5', v_match.p5_email),
    ('p6', v_match.p6_email)
  ) as seats(side, email)
  where nullif(btrim(seats.email), '') is not null;

  if coalesce(jsonb_array_length(v_participants), 0) < 2 then
    raise exception using errcode = 'P0001', message = 'MATCH_PARTICIPANTS_INVALID';
  end if;

  if (select count(distinct value->>'email') from jsonb_array_elements(v_participants)) <>
     jsonb_array_length(v_participants) then
    raise exception using errcode = 'P0001', message = 'MATCH_PARTICIPANTS_DUPLICATED';
  end if;

  if not exists (
    select 1 from jsonb_array_elements(v_participants) p
    where p->>'email' = lower(btrim(p_user_email))
  ) then
    raise exception using errcode = '42501', message = 'CALLER_NOT_PARTICIPANT';
  end if;

  if v_match.tournament_result_recorded then
    return jsonb_build_object('recorded', true, 'duplicate', true);
  end if;
  if v_match.status <> 'finished' then
    raise exception using errcode = 'P0001', message = 'MATCH_NOT_FINISHED';
  end if;
  if v_match.mode <> 'ffa' then
    raise exception using errcode = 'P0001', message = 'MATCH_MODE_NOT_FFA';
  end if;

  select * into v_tournament
  from public.tournaments t
  where t.id = v_match.tournament_id;
  if not found or v_tournament.format <> 'group_points' then
    raise exception using errcode = 'P0001', message = 'TOURNAMENT_FORMAT_UNSUPPORTED';
  end if;

  v_stats := v_match.game_state->'tournamentStats';
  v_winner_side := v_match.game_state->>'winner';
  if v_stats is null or jsonb_typeof(v_stats) <> 'object'
     or jsonb_typeof(v_stats->'kills') <> 'object'
     or jsonb_typeof(v_stats->'placement') <> 'object'
     or nullif(v_winner_side, '') is null then
    raise exception using errcode = 'P0001', message = 'MATCH_STATS_MISSING';
  end if;

  if not exists (
    select 1 from jsonb_array_elements(v_participants) p
    where p->>'side' = v_winner_side
  ) then
    raise exception using errcode = 'P0001', message = 'MATCH_WINNER_INVALID';
  end if;

  v_winner_email := nullif(lower(btrim(coalesce(v_match.winner_email, ''))), '');
  if v_winner_email is not null and not exists (
    select 1 from jsonb_array_elements(v_participants) p
    where p->>'email' = v_winner_email
  ) then
    raise exception using errcode = 'P0001', message = 'RECORDED_WINNER_NOT_PARTICIPANT';
  end if;

  select array_agg(p->>'email' order by p->>'email')
    into v_emails
  from jsonb_array_elements(v_participants) p;

  -- Lock every participating entry in a stable order before applying any score.
  perform 1
  from public.tournament_entries e
  where e.tournament_id = v_tournament.id
    and lower(e.user_email) = any(v_emails)
  order by lower(e.user_email)
  for update;

  select count(*) into v_entry_count
  from public.tournament_entries e
  where e.tournament_id = v_tournament.id
    and lower(e.user_email) = any(v_emails);
  if v_entry_count <> cardinality(v_emails) then
    raise exception using errcode = 'P0001', message = 'TOURNAMENT_ENTRY_MISSING';
  end if;

  select count(distinct e.group_id) into v_group_count
  from public.tournament_entries e
  where e.tournament_id = v_tournament.id
    and lower(e.user_email) = any(v_emails)
    and nullif(e.group_id, '') is not null;
  if v_group_count <> 1 or exists (
    select 1 from public.tournament_entries e
    where e.tournament_id = v_tournament.id
      and lower(e.user_email) = any(v_emails)
      and nullif(e.group_id, '') is null
  ) then
    raise exception using errcode = 'P0001', message = 'TOURNAMENT_GROUP_ASSIGNMENT_INVALID';
  end if;

  v_points_per_kill := greatest(coalesce(v_tournament.points_per_kill, 1), 0);
  v_match_key := coalesce(v_match.legacy_id, v_match.id::text);

  for v_participant in select value from jsonb_array_elements(v_participants)
  loop
    v_email := v_participant->>'email';
    v_side := v_participant->>'side';

    select * into v_entry
    from public.tournament_entries e
    where e.tournament_id = v_tournament.id
      and lower(e.user_email) = v_email
    for update;

    -- The per-entry ledger also repairs safely after a legacy partial write.
    if v_entry.processed_matches ? v_match_key then
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'email', v_email, 'duplicate', true
      ));
      continue;
    end if;

    v_kills_raw := v_stats->'kills'->>v_side;
    if v_kills_raw ~ '^-?[0-9]+([.][0-9]+)?

    v_placement_raw := v_stats->'placement'->>v_side;
    if v_placement_raw ~ '^-?[0-9]+([.][0-9]+)?
      v_placement := floor(v_placement_raw::numeric)::integer;
    else
      v_placement := case when v_side = v_winner_side
        then 1 else jsonb_array_length(v_participants) end;
    end if;

    v_placement_points := 0;
    if jsonb_typeof(v_tournament.placement_points) = 'object' then
      v_kills_raw := v_tournament.placement_points->>v_placement::text;
      if v_kills_raw ~ '^-?[0-9]+([.][0-9]+)?$' then
        v_placement_points := v_kills_raw::numeric;
      end if;
    end if;
    if not (v_tournament.placement_points ? v_placement::text) then
      v_placement_points := case v_placement
        when 1 then 10 when 2 then 7 when 3 then 5
        when 4 then 3 when 5 then 2 when 6 then 1 else 0 end;
    end if;

    v_gained := round((v_kills * v_points_per_kill) + v_placement_points, 2);

    if coalesce(v_entry.kills, 0)::bigint + v_kills::bigint > 2147483647 then
      raise exception using errcode = 'P0001', message = 'TOURNAMENT_KILL_TOTAL_OVERFLOW';
    end if;

    update public.tournament_entries
    set kills = coalesce(v_entry.kills, 0) + v_kills,
        placement = v_placement,
        points = round(coalesce(v_entry.points, 0) + v_gained, 2),
        processed_matches = v_entry.processed_matches || jsonb_build_array(v_match_key),
        updated_at = now()
    where id = v_entry.id;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'email', v_email,
      'kills', v_kills,
      'placement', v_placement,
      'points', v_gained
    ));
  end loop;

  update public.matches
  set tournament_result_recorded = true,
      updated_at = now()
  where id = v_match.id;

  return jsonb_build_object(
    'recorded', true,
    'tournament_id', v_tournament.id,
    'results', v_results
  );
end;
$$;

revoke all on function public.record_tournament_result(text, text) from public, anon, authenticated;
grant execute on function public.record_tournament_result(text, text) to service_role;

       and v_kills_raw::numeric between 0 and 2147483647 then
      v_kills := floor(v_kills_raw::numeric)::integer;
    else
      v_kills := 0;
    end if;

    v_placement_raw := v_stats->'placement'->>v_side;
    if v_placement_raw ~ '^-?[0-9]+([.][0-9]+)?$'
       and floor(v_placement_raw::numeric) >= 1 then
      v_placement := floor(v_placement_raw::numeric)::integer;
    else
      v_placement := case when v_side = v_winner_side
        then 1 else jsonb_array_length(v_participants) end;
    end if;

    v_placement_points := 0;
    if jsonb_typeof(v_tournament.placement_points) = 'object' then
      v_kills_raw := v_tournament.placement_points->>v_placement::text;
      if v_kills_raw ~ '^-?[0-9]+([.][0-9]+)?$' then
        v_placement_points := v_kills_raw::numeric;
      end if;
    end if;
    if not (v_tournament.placement_points ? v_placement::text) then
      v_placement_points := case v_placement
        when 1 then 10 when 2 then 7 when 3 then 5
        when 4 then 3 when 5 then 2 when 6 then 1 else 0 end;
    end if;

    v_gained := round((v_kills * v_points_per_kill) + v_placement_points, 2);

    update public.tournament_entries
    set kills = coalesce(v_entry.kills, 0) + v_kills,
        placement = v_placement,
        points = round(coalesce(v_entry.points, 0) + v_gained, 2),
        processed_matches = v_entry.processed_matches || jsonb_build_array(v_match_key),
        updated_at = now()
    where id = v_entry.id;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'email', v_email,
      'kills', v_kills,
      'placement', v_placement,
      'points', v_gained
    ));
  end loop;

  update public.matches
  set tournament_result_recorded = true,
      updated_at = now()
  where id = v_match.id;

  return jsonb_build_object(
    'recorded', true,
    'tournament_id', v_tournament.id,
    'results', v_results
  );
end;
$$;

revoke all on function public.record_tournament_result(text, text) from public, anon, authenticated;
grant execute on function public.record_tournament_result(text, text) to service_role;

       and floor(v_placement_raw::numeric) between 1 and 2147483647 then
      v_placement := floor(v_placement_raw::numeric)::integer;
    else
      v_placement := case when v_side = v_winner_side
        then 1 else jsonb_array_length(v_participants) end;
    end if;

    v_placement_points := 0;
    if jsonb_typeof(v_tournament.placement_points) = 'object' then
      v_kills_raw := v_tournament.placement_points->>v_placement::text;
      if v_kills_raw ~ '^-?[0-9]+([.][0-9]+)?$' then
        v_placement_points := v_kills_raw::numeric;
      end if;
    end if;
    if not (v_tournament.placement_points ? v_placement::text) then
      v_placement_points := case v_placement
        when 1 then 10 when 2 then 7 when 3 then 5
        when 4 then 3 when 5 then 2 when 6 then 1 else 0 end;
    end if;

    v_gained := round((v_kills * v_points_per_kill) + v_placement_points, 2);

    update public.tournament_entries
    set kills = coalesce(v_entry.kills, 0) + v_kills,
        placement = v_placement,
        points = round(coalesce(v_entry.points, 0) + v_gained, 2),
        processed_matches = v_entry.processed_matches || jsonb_build_array(v_match_key),
        updated_at = now()
    where id = v_entry.id;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'email', v_email,
      'kills', v_kills,
      'placement', v_placement,
      'points', v_gained
    ));
  end loop;

  update public.matches
  set tournament_result_recorded = true,
      updated_at = now()
  where id = v_match.id;

  return jsonb_build_object(
    'recorded', true,
    'tournament_id', v_tournament.id,
    'results', v_results
  );
end;
$$;

revoke all on function public.record_tournament_result(text, text) from public, anon, authenticated;
grant execute on function public.record_tournament_result(text, text) to service_role;

       and v_kills_raw::numeric between 0 and 2147483647 then
      v_kills := floor(v_kills_raw::numeric)::integer;
    else
      v_kills := 0;
    end if;

    v_placement_raw := v_stats->'placement'->>v_side;
    if v_placement_raw ~ '^-?[0-9]+([.][0-9]+)?$'
       and floor(v_placement_raw::numeric) >= 1 then
      v_placement := floor(v_placement_raw::numeric)::integer;
    else
      v_placement := case when v_side = v_winner_side
        then 1 else jsonb_array_length(v_participants) end;
    end if;

    v_placement_points := 0;
    if jsonb_typeof(v_tournament.placement_points) = 'object' then
      v_kills_raw := v_tournament.placement_points->>v_placement::text;
      if v_kills_raw ~ '^-?[0-9]+([.][0-9]+)?$' then
        v_placement_points := v_kills_raw::numeric;
      end if;
    end if;
    if not (v_tournament.placement_points ? v_placement::text) then
      v_placement_points := case v_placement
        when 1 then 10 when 2 then 7 when 3 then 5
        when 4 then 3 when 5 then 2 when 6 then 1 else 0 end;
    end if;

    v_gained := round((v_kills * v_points_per_kill) + v_placement_points, 2);

    update public.tournament_entries
    set kills = coalesce(v_entry.kills, 0) + v_kills,
        placement = v_placement,
        points = round(coalesce(v_entry.points, 0) + v_gained, 2),
        processed_matches = v_entry.processed_matches || jsonb_build_array(v_match_key),
        updated_at = now()
    where id = v_entry.id;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'email', v_email,
      'kills', v_kills,
      'placement', v_placement,
      'points', v_gained
    ));
  end loop;

  update public.matches
  set tournament_result_recorded = true,
      updated_at = now()
  where id = v_match.id;

  return jsonb_build_object(
    'recorded', true,
    'tournament_id', v_tournament.id,
    'results', v_results
  );
end;
$$;

revoke all on function public.record_tournament_result(text, text) from public, anon, authenticated;
grant execute on function public.record_tournament_result(text, text) to service_role;
