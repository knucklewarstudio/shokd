-- Enforce tournament registration on the server when joining a tournament lobby.
-- The UI filters available tournaments, but this prevents direct RPC bypasses.
CREATE OR REPLACE FUNCTION public.join_authenticated_match_seat(p_match_id uuid, p_display_name text, p_deck jsonb)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_name text := left(trim(coalesce(p_display_name, '')), 60);
  v_match public.matches;
  v_side text;
  v_color text;
  v_colors jsonb;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_match_id is null or jsonb_typeof(coalesce(p_deck, '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid join request' using errcode = '22023';
  end if;
  if length(v_name) = 0 then v_name := split_part(v_email, '@', 1); end if;

  select * into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then raise exception 'Lobby not found' using errcode = 'P0002'; end if;
  if v_match.status <> 'waiting' then raise exception 'This match is no longer accepting players' using errcode = '22023'; end if;

  IF v_match.tournament_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.tournaments t
    JOIN public.tournament_entries e ON e.tournament_id = t.id
    WHERE t.id = v_match.tournament_id
      AND t.status IN ('open', 'live')
      AND lower(e.user_email) = lower(v_email)
  ) THEN
    RAISE EXCEPTION 'You must be registered in this tournament to join its lobby.' USING errcode = '42501';
  END IF;

  if lower(coalesce(v_match.host_email, '')) = v_email
    or lower(coalesce(v_match.guest_email, '')) = v_email
    or lower(coalesce(v_match.ally_email, '')) = v_email
    or lower(coalesce(v_match.foe_email, '')) = v_email
    or lower(coalesce(v_match.p5_email, '')) = v_email
    or lower(coalesce(v_match.p6_email, '')) = v_email then
    return v_match;
  end if;

  if v_match.mode = 'duel' then
    if coalesce(v_match.guest_email, '') = '' then v_side := 'bot'; end if;
  elsif v_match.mode = 'teams' then
    if coalesce(v_match.guest_email, '') = '' then v_side := 'bot';
    elsif coalesce(v_match.ally_email, '') = '' then v_side := 'ally';
    elsif coalesce(v_match.foe_email, '') = '' then v_side := 'foe';
    end if;
  else
    if coalesce(v_match.guest_email, '') = '' then v_side := 'bot';
    elsif coalesce(v_match.ally_email, '') = '' then v_side := 'ally';
    elsif coalesce(v_match.foe_email, '') = '' then v_side := 'foe';
    elsif v_match.players >= 5 and coalesce(v_match.p5_email, '') = '' then v_side := 'p5';
    elsif v_match.players >= 6 and coalesce(v_match.p6_email, '') = '' then v_side := 'p6';
    end if;
  end if;

  if v_side is null then raise exception 'No open seat is available' using errcode = '22023'; end if;

  v_colors := coalesce(v_match.seat_colors, '{}'::jsonb);
  if v_match.mode = 'ffa' then
    select c into v_color
    from unnest(array['lime', 'red', 'blue', 'orange']) as c
    where not (v_colors ? c)
    limit 1;
    if v_color is null then raise exception 'No FFA color is available' using errcode = '22023'; end if;
    v_colors := v_colors || jsonb_build_object(v_side, v_color);
  end if;

  if v_side = 'bot' then
    update public.matches set guest_email=v_email, guest_name=v_name, guest_deck=p_deck,
      guest_ready=false, seat_colors=v_colors, updated_at=now()
    where id=p_match_id returning * into v_match;
  elsif v_side = 'ally' then
    update public.matches set ally_email=v_email, ally_name=v_name, ally_deck=p_deck,
      ally_ready=false, seat_colors=v_colors, updated_at=now()
    where id=p_match_id returning * into v_match;
  elsif v_side = 'foe' then
    update public.matches set foe_email=v_email, foe_name=v_name, foe_deck=p_deck,
      foe_ready=false, seat_colors=v_colors, updated_at=now()
    where id=p_match_id returning * into v_match;
  elsif v_side = 'p5' then
    update public.matches set p5_email=v_email, p5_name=v_name, p5_deck=p_deck,
      p5_ready=false, seat_colors=v_colors, updated_at=now()
    where id=p_match_id returning * into v_match;
  elsif v_side = 'p6' then
    update public.matches set p6_email=v_email, p6_name=v_name, p6_deck=p_deck,
      p6_ready=false, seat_colors=v_colors, updated_at=now()
    where id=p_match_id returning * into v_match;
  end if;
  return v_match;
end;
$function$;;

