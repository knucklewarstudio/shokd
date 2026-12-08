-- Include tournament association in public-safe lobby previews so shared links
-- open the correct multi-mode tournament lobby component.
CREATE OR REPLACE FUNCTION private.match_lobby_preview(p_match public.matches)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'id', (p_match).id,
    'code', (p_match).code,
    'status', (p_match).status,
    'mode', (p_match).mode,
    'variant', (p_match).variant,
    'players', (p_match).players,
    'scenario', (p_match).scenario,
    'map', (p_match).map,
    'size', (p_match).size,
    'tournament_id', (p_match).tournament_id,
    'host_email', case when lower(coalesce((p_match).host_email,'')) = private.current_user_email()
      then (p_match).host_email when coalesce((p_match).host_email,'') <> '' then 'occupied' else '' end,
    'host_name', (p_match).host_name,
    'guest_email', case when lower(coalesce((p_match).guest_email,'')) = private.current_user_email()
      then (p_match).guest_email when coalesce((p_match).guest_email,'') <> '' then 'occupied' else '' end,
    'guest_name', (p_match).guest_name,
    'ally_email', case when lower(coalesce((p_match).ally_email,'')) = private.current_user_email()
      then (p_match).ally_email when coalesce((p_match).ally_email,'') <> '' then 'occupied' else '' end,
    'ally_name', (p_match).ally_name,
    'foe_email', case when lower(coalesce((p_match).foe_email,'')) = private.current_user_email()
      then (p_match).foe_email when coalesce((p_match).foe_email,'') <> '' then 'occupied' else '' end,
    'foe_name', (p_match).foe_name,
    'p5_email', case when lower(coalesce((p_match).p5_email,'')) = private.current_user_email()
      then (p_match).p5_email when coalesce((p_match).p5_email,'') <> '' then 'occupied' else '' end,
    'p5_name', (p_match).p5_name,
    'p6_email', case when lower(coalesce((p_match).p6_email,'')) = private.current_user_email()
      then (p_match).p6_email when coalesce((p_match).p6_email,'') <> '' then 'occupied' else '' end,
    'p6_name', (p_match).p6_name
  )
$function$;;

