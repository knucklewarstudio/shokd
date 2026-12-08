-- Idempotently record human player statistics for completed multi-mode online matches.
-- This updates match history and profile counters only; it never changes credits or rewards.
CREATE OR REPLACE FUNCTION public.record_online_multimode_match_result(
  p_match_id uuid,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_match public.matches%rowtype;
  v_caller_email text;
  v_winner_side text;
  v_winner_email text;
  v_participants jsonb;
  v_participant jsonb;
  v_email text;
  v_side text;
  v_team text;
  v_profile public.profiles%rowtype;
  v_won boolean;
  v_teammates jsonb;
  v_opponent_emails text;
  v_opponent_names text;
  v_units_raw text;
  v_units integer;
  v_difficulty text;
  v_ledger_key text;
  v_result_id uuid;
  v_recorded integer := 0;
BEGIN
  IF p_match_id IS NULL OR p_user_id IS NULL THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'MATCH_AND_USER_REQUIRED';
  END IF;

  SELECT * INTO v_match
  FROM public.matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING errcode = 'P0002', message = 'MATCH_NOT_FOUND';
  END IF;
  IF v_match.status <> 'finished' THEN
    RAISE EXCEPTION USING errcode = 'P0001', message = 'MATCH_NOT_FINISHED';
  END IF;
  IF v_match.mode NOT IN ('duel', 'teams', 'assassins', 'ffa') THEN
    RAISE EXCEPTION USING errcode = 'P0001', message = 'MATCH_MODE_UNSUPPORTED';
  END IF;

  v_winner_side := nullif(v_match.game_state->>'winner', '');
  v_winner_email := nullif(lower(btrim(coalesce(v_match.winner_email, ''))), '');
  IF v_winner_side IS NULL OR v_winner_email IS NULL THEN
    RAISE EXCEPTION USING errcode = 'P0001', message = 'MATCH_WINNER_INVALID';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM (VALUES
      ('player', v_match.host_email),
      ('bot', v_match.guest_email),
      ('ally', v_match.ally_email),
      ('foe', v_match.foe_email),
      ('p5', v_match.p5_email),
      ('p6', v_match.p6_email)
    ) AS seats(side, email)
    WHERE side = v_winner_side AND lower(coalesce(email, '')) = v_winner_email
  ) THEN
    RAISE EXCEPTION USING errcode = 'P0001', message = 'MATCH_WINNER_INVALID';
  END IF;

  SELECT lower(btrim(email)) INTO v_caller_email
  FROM public.profiles
  WHERE id = p_user_id;
  IF v_caller_email IS NULL THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'CALLER_PROFILE_NOT_FOUND';
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'side', seats.side,
    'email', lower(btrim(seats.email)),
    'name', coalesce(nullif(btrim(seats.display_name), ''), split_part(seats.email, '@', 1)),
    'team', CASE
      WHEN v_match.mode = 'teams' AND seats.side IN ('player', 'ally') THEN 'lime'
      WHEN v_match.mode = 'teams' AND seats.side IN ('bot', 'foe') THEN 'rose'
      ELSE seats.side
    END
  ))
  INTO v_participants
  FROM (VALUES
    ('player', v_match.host_email, v_match.host_name),
    ('bot', v_match.guest_email, v_match.guest_name),
    ('ally', v_match.ally_email, v_match.ally_name),
    ('foe', v_match.foe_email, v_match.foe_name),
    ('p5', v_match.p5_email, v_match.p5_name),
    ('p6', v_match.p6_email, v_match.p6_name)
  ) AS seats(side, email, display_name)
  WHERE nullif(btrim(coalesce(seats.email, '')), '') IS NOT NULL
    AND lower(seats.email) NOT LIKE 'shokd-bot:%';

  IF coalesce(jsonb_array_length(v_participants), 0) < 1 THEN
    RAISE EXCEPTION USING errcode = 'P0001', message = 'MATCH_PARTICIPANTS_INVALID';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_participants) AS p(value)
    WHERE p.value->>'email' = v_caller_email
  ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'CALLER_NOT_PARTICIPANT';
  END IF;

  -- Lock player profiles in a stable order before writing any result.
  PERFORM 1
  FROM public.profiles p
  WHERE lower(p.email) IN (
    SELECT value->>'email' FROM jsonb_array_elements(v_participants)
  )
  ORDER BY p.id
  FOR UPDATE;

  v_difficulty := CASE
    WHEN v_match.game_state->>'difficulty' IN ('easy', 'normal', 'hard')
      THEN v_match.game_state->>'difficulty'
    ELSE 'normal'
  END;

  FOR v_participant IN SELECT value FROM jsonb_array_elements(v_participants)
  LOOP
    v_email := v_participant->>'email';
    v_side := v_participant->>'side';
    v_team := v_participant->>'team';

    SELECT * INTO v_profile
    FROM public.profiles p
    WHERE lower(p.email) = v_email
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING errcode = 'P0001', message = 'MATCH_PLAYER_PROFILE_MISSING';
    END IF;

    v_won := CASE
      WHEN v_match.mode = 'teams' THEN
        v_team = CASE WHEN v_winner_side IN ('player', 'ally') THEN 'lime' ELSE 'rose' END
      ELSE v_side = v_winner_side
    END;

    SELECT coalesce(jsonb_agg(p.value->>'email'), '[]'::jsonb)
    INTO v_teammates
    FROM jsonb_array_elements(v_participants) AS p(value)
    WHERE p.value->>'email' <> v_email
      AND v_match.mode = 'teams'
      AND p.value->>'team' = v_team;

    SELECT string_agg(p.value->>'email', ',' ORDER BY p.value->>'side'),
           string_agg(p.value->>'name', ', ' ORDER BY p.value->>'side')
    INTO v_opponent_emails, v_opponent_names
    FROM jsonb_array_elements(v_participants) AS p(value)
    WHERE p.value->>'email' <> v_email
      AND (v_match.mode <> 'teams' OR p.value->>'team' <> v_team);

    v_units_raw := v_match.game_state->'unitKills'->>v_side;
    IF v_units_raw ~ '^[0-9]+$' AND v_units_raw::numeric <= 2147483647 THEN
      v_units := v_units_raw::integer;
    ELSE
      v_units := 0;
    END IF;

    v_ledger_key := 'online-multimode:' || v_match.id::text || ':' || v_profile.id::text;
    v_result_id := NULL;

    INSERT INTO public.match_results (
      legacy_id, player_email, player_name, opponent_email, opponent_name,
      teammate_emails, won, mode, variant, scenario, difficulty, turns, units_destroyed, map_id
    ) VALUES (
      v_ledger_key,
      v_email,
      coalesce(nullif(btrim(v_profile.display_name), ''), split_part(v_profile.email, '@', 1)),
      nullif(coalesce(v_opponent_emails, ''), ''),
      nullif(coalesce(v_opponent_names, ''), ''),
      v_teammates,
      v_won,
      'online',
      v_match.variant,
      v_match.scenario,
      v_difficulty,
      greatest(coalesce(v_match.turn_number, 0), 0),
      v_units,
      CASE WHEN coalesce(v_match.map, 'open') = 'open' THEN NULL ELSE v_match.map END
    )
    ON CONFLICT (legacy_id) DO NOTHING
    RETURNING id INTO v_result_id;

    IF v_result_id IS NOT NULL THEN
      UPDATE public.profiles
      SET games = games + 1,
          wins = wins + CASE WHEN v_won THEN 1 ELSE 0 END,
          losses = losses + CASE WHEN v_won THEN 0 ELSE 1 END,
          streak = CASE WHEN v_won THEN streak + 1 ELSE 0 END,
          best_streak = greatest(best_streak, CASE WHEN v_won THEN streak + 1 ELSE 0 END),
          updated_at = now()
      WHERE id = v_profile.id;
      v_recorded := v_recorded + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'recorded', true,
    'duplicate', v_recorded = 0,
    'match_id', v_match.id,
    'players_recorded', v_recorded
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.record_online_multimode_match_result(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_online_multimode_match_result(uuid, uuid) TO service_role;
