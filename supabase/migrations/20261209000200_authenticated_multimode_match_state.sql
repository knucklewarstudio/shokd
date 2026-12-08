-- Read multi-mode match state through an authenticated, privacy-aware projection.
-- Raw matches rows remain inaccessible to ordinary clients.
CREATE OR REPLACE FUNCTION public.get_authenticated_match_state(p_match_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_email text := private.current_user_email();
  v_match public.matches;
  v_is_host boolean;
  v_is_player boolean;
  v_is_spectator boolean;
  v_is_admin boolean;
  v_spectators jsonb;
BEGIN
  IF auth.uid() IS NULL OR v_email IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING errcode = '42501';
  END IF;

  SELECT * INTO v_match
  FROM public.matches
  WHERE id = p_match_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING errcode = 'P0002';
  END IF;

  v_is_host := lower(coalesce(v_match.host_email, '')) = v_email;
  v_is_player := v_is_host
    OR lower(coalesce(v_match.guest_email, '')) = v_email
    OR lower(coalesce(v_match.ally_email, '')) = v_email
    OR lower(coalesce(v_match.foe_email, '')) = v_email
    OR lower(coalesce(v_match.p5_email, '')) = v_email
    OR lower(coalesce(v_match.p6_email, '')) = v_email;
  v_is_spectator := EXISTS (
    SELECT 1
    FROM jsonb_array_elements(coalesce(v_match.spectators, '[]'::jsonb)) AS s(value)
    WHERE lower(coalesce(s.value->>'email', '')) = v_email
  );
  v_is_admin := private.is_admin();

  IF NOT (v_is_player OR v_is_spectator OR v_is_admin) THEN
    RAISE EXCEPTION 'You are not a participant or spectator in this match' USING errcode = '42501';
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'email', CASE
      WHEN lower(coalesce(s.value->>'email', '')) = v_email THEN s.value->>'email'
      WHEN coalesce(s.value->>'email', '') <> '' THEN 'occupied'
      ELSE ''
    END,
    'name', coalesce(s.value->>'name', 'Spectator')
  )), '[]'::jsonb)
  INTO v_spectators
  FROM jsonb_array_elements(coalesce(v_match.spectators, '[]'::jsonb)) AS s(value);

  RETURN jsonb_build_object(
    'id', v_match.id,
    'code', v_match.code,
    'status', v_match.status,
    'mode', v_match.mode,
    'variant', v_match.variant,
    'players', v_match.players,
    'scenario', v_match.scenario,
    'map', v_match.map,
    'size', v_match.size,
    'tournament_id', v_match.tournament_id,
    'turn_number', v_match.turn_number,
    'winner_email', CASE WHEN lower(coalesce(v_match.winner_email, '')) = v_email
      THEN v_match.winner_email WHEN coalesce(v_match.winner_email, '') <> '' THEN 'occupied' ELSE '' END,
    'game_state', CASE
      WHEN v_is_spectator AND NOT v_is_player
        THEN jsonb_set(coalesce(v_match.game_state, '{}'::jsonb), '{hand}', '{}'::jsonb, true)
      ELSE coalesce(v_match.game_state, '{}'::jsonb)
    END,
    'seat_colors', coalesce(v_match.seat_colors, '{}'::jsonb),
    'spectators', v_spectators,
    'host_email', CASE WHEN v_is_host THEN v_match.host_email
      WHEN lower(coalesce(v_match.host_email, '')) LIKE 'shokd-bot:%' THEN v_match.host_email
      WHEN coalesce(v_match.host_email, '') <> '' THEN 'occupied' ELSE '' END,
    'host_name', v_match.host_name,
    'host_deck', CASE WHEN v_is_host AND v_match.status = 'waiting'
      THEN coalesce(v_match.host_deck, '[]'::jsonb) ELSE '[]'::jsonb END,
    'host_ready', v_match.host_ready,
    'guest_email', CASE WHEN lower(coalesce(v_match.guest_email, '')) = v_email THEN v_match.guest_email
      WHEN lower(coalesce(v_match.guest_email, '')) LIKE 'shokd-bot:%' THEN v_match.guest_email
      WHEN coalesce(v_match.guest_email, '') <> '' THEN 'occupied' ELSE '' END,
    'guest_name', v_match.guest_name,
    'guest_deck', CASE WHEN v_is_host AND v_match.status = 'waiting'
      THEN coalesce(v_match.guest_deck, '[]'::jsonb) ELSE '[]'::jsonb END,
    'guest_ready', v_match.guest_ready,
    'ally_email', CASE WHEN lower(coalesce(v_match.ally_email, '')) = v_email THEN v_match.ally_email
      WHEN lower(coalesce(v_match.ally_email, '')) LIKE 'shokd-bot:%' THEN v_match.ally_email
      WHEN coalesce(v_match.ally_email, '') <> '' THEN 'occupied' ELSE '' END,
    'ally_name', v_match.ally_name,
    'ally_deck', CASE WHEN v_is_host AND v_match.status = 'waiting'
      THEN coalesce(v_match.ally_deck, '[]'::jsonb) ELSE '[]'::jsonb END,
    'ally_ready', v_match.ally_ready,
    'foe_email', CASE WHEN lower(coalesce(v_match.foe_email, '')) = v_email THEN v_match.foe_email
      WHEN lower(coalesce(v_match.foe_email, '')) LIKE 'shokd-bot:%' THEN v_match.foe_email
      WHEN coalesce(v_match.foe_email, '') <> '' THEN 'occupied' ELSE '' END,
    'foe_name', v_match.foe_name,
    'foe_deck', CASE WHEN v_is_host AND v_match.status = 'waiting'
      THEN coalesce(v_match.foe_deck, '[]'::jsonb) ELSE '[]'::jsonb END,
    'foe_ready', v_match.foe_ready,
    'p5_email', CASE WHEN lower(coalesce(v_match.p5_email, '')) = v_email THEN v_match.p5_email
      WHEN lower(coalesce(v_match.p5_email, '')) LIKE 'shokd-bot:%' THEN v_match.p5_email
      WHEN coalesce(v_match.p5_email, '') <> '' THEN 'occupied' ELSE '' END,
    'p5_name', v_match.p5_name,
    'p5_deck', CASE WHEN v_is_host AND v_match.status = 'waiting'
      THEN coalesce(v_match.p5_deck, '[]'::jsonb) ELSE '[]'::jsonb END,
    'p5_ready', v_match.p5_ready,
    'p6_email', CASE WHEN lower(coalesce(v_match.p6_email, '')) = v_email THEN v_match.p6_email
      WHEN lower(coalesce(v_match.p6_email, '')) LIKE 'shokd-bot:%' THEN v_match.p6_email
      WHEN coalesce(v_match.p6_email, '') <> '' THEN 'occupied' ELSE '' END,
    'p6_name', v_match.p6_name,
    'p6_deck', CASE WHEN v_is_host AND v_match.status = 'waiting'
      THEN coalesce(v_match.p6_deck, '[]'::jsonb) ELSE '[]'::jsonb END,
    'p6_ready', v_match.p6_ready
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_authenticated_match_state(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_authenticated_match_state(uuid) TO authenticated;
