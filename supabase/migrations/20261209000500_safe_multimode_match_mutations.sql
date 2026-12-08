-- Prevent authenticated callers from receiving raw matches rows (which contain
-- every player's email and private deck). Mutation wrappers return only the
-- privacy-aware projection from get_authenticated_match_state.
CREATE OR REPLACE FUNCTION public.create_authenticated_match_lobby_safe(
  p_code text, p_mode text, p_variant text, p_players integer, p_scenario text,
  p_map text, p_size integer, p_host_name text, p_host_deck jsonb,
  p_seat_colors jsonb DEFAULT '{}'::jsonb, p_tournament_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.matches;
BEGIN
  v_match := public.create_authenticated_match_lobby(
    p_code,p_mode,p_variant,p_players,p_scenario,p_map,p_size,p_host_name,
    p_host_deck,p_seat_colors,p_tournament_id
  );
  RETURN public.get_authenticated_match_state(v_match.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.join_authenticated_match_seat_safe(
  p_match_id uuid, p_display_name text, p_deck jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.matches;
BEGIN
  v_match := public.join_authenticated_match_seat(p_match_id,p_display_name,p_deck);
  RETURN public.get_authenticated_match_state(v_match.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.add_authenticated_match_spectator_safe(
  p_match_id uuid, p_display_name text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.matches;
BEGIN
  v_match := public.add_authenticated_match_spectator(p_match_id,p_display_name);
  RETURN public.get_authenticated_match_state(v_match.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.manage_authenticated_match_bot_safe(
  p_match_id uuid, p_action text, p_side text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.matches;
BEGIN
  v_match := public.manage_authenticated_match_bot(p_match_id,p_action,p_side);
  RETURN public.get_authenticated_match_state(v_match.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_authenticated_match_ready_safe(
  p_match_id uuid, p_ready boolean
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.matches;
BEGIN
  v_match := public.set_authenticated_match_ready(p_match_id,p_ready);
  RETURN public.get_authenticated_match_state(v_match.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_authenticated_match_seat_color_safe(
  p_match_id uuid, p_color text
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.matches;
BEGIN
  v_match := public.set_authenticated_match_seat_color(p_match_id,p_color);
  RETURN public.get_authenticated_match_state(v_match.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.start_authenticated_match_safe(
  p_match_id uuid, p_initial_state jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.matches;
BEGIN
  v_match := public.start_authenticated_match(p_match_id,p_initial_state);
  RETURN public.get_authenticated_match_state(v_match.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_authenticated_match_state_safe(
  p_match_id uuid, p_expected_seq bigint, p_state jsonb
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE v_match public.matches;
BEGIN
  v_match := public.submit_authenticated_match_state(p_match_id,p_expected_seq,p_state);
  RETURN public.get_authenticated_match_state(v_match.id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.leave_authenticated_match_lobby_safe(p_match_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.leave_authenticated_match_lobby(p_match_id);
  RETURN jsonb_build_object('ok', true);
END;
$function$;

-- Raw mutation RPCs return public.matches and therefore stay service-role-only.
REVOKE ALL ON FUNCTION public.create_authenticated_match_lobby(text,text,text,integer,text,text,integer,text,jsonb,jsonb,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_authenticated_match_lobby(text,text,text,integer,text,text,integer,text,jsonb,jsonb,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.join_authenticated_match_seat(uuid,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_authenticated_match_seat(uuid,text,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.leave_authenticated_match_lobby(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leave_authenticated_match_lobby(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.add_authenticated_match_spectator(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_authenticated_match_spectator(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.manage_authenticated_match_bot(uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_authenticated_match_bot(uuid,text,text) TO service_role;
REVOKE ALL ON FUNCTION public.set_authenticated_match_ready(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_authenticated_match_ready(uuid,boolean) TO service_role;
REVOKE ALL ON FUNCTION public.set_authenticated_match_seat_color(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_authenticated_match_seat_color(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.start_authenticated_match(uuid,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_authenticated_match(uuid,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.submit_authenticated_match_state(uuid,bigint,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_authenticated_match_state(uuid,bigint,jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.create_authenticated_match_lobby_safe(text,text,text,integer,text,text,integer,text,jsonb,jsonb,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_authenticated_match_lobby_safe(text,text,text,integer,text,text,integer,text,jsonb,jsonb,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.join_authenticated_match_seat_safe(uuid,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_authenticated_match_seat_safe(uuid,text,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.leave_authenticated_match_lobby_safe(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_authenticated_match_lobby_safe(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.add_authenticated_match_spectator_safe(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_authenticated_match_spectator_safe(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.manage_authenticated_match_bot_safe(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_authenticated_match_bot_safe(uuid,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.set_authenticated_match_ready_safe(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_authenticated_match_ready_safe(uuid,boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.set_authenticated_match_seat_color_safe(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_authenticated_match_seat_color_safe(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.start_authenticated_match_safe(uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_authenticated_match_safe(uuid,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_authenticated_match_state_safe(uuid,bigint,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_authenticated_match_state_safe(uuid,bigint,jsonb) TO authenticated;
