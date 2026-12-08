-- The original matches table predates the configurable board-size field.
-- Add it before compiling RPCs that read or write matches.size.
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS size integer NOT NULL DEFAULT 9
  CHECK (size IN (7, 9, 11, 13));

-- Restore the complete multi-mode match RPC backend from the live Supabase schema.
-- Supports Duel, Teams 2v2, Assassins, and Free-for-all.
-- This migration only restores schema/function definitions; it does not touch player data,
-- match records, wallets, credits, purchases, card unlocks, or reward ledgers.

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
$function$;


CREATE OR REPLACE FUNCTION public.create_authenticated_match_lobby(p_code text, p_mode text, p_variant text, p_players integer, p_scenario text, p_map text, p_size integer, p_host_name text, p_host_deck jsonb, p_seat_colors jsonb DEFAULT '{}'::jsonb, p_tournament_id uuid DEFAULT NULL::uuid)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_name text := left(trim(coalesce(p_host_name, '')), 60);
  v_match public.matches;
  v_color_count integer;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_code is null or p_code !~ '^[A-Z0-9]{5}$' then
    raise exception 'Invalid lobby code' using errcode = '22023';
  end if;
  if p_mode not in ('duel', 'teams', 'assassins', 'ffa') then
    raise exception 'Invalid match mode' using errcode = '22023';
  end if;
  if p_variant not in ('classic', 'control', 'teams', 'assassins', 'ffa') then
    raise exception 'Invalid match variant' using errcode = '22023';
  end if;
  if (p_mode = 'teams' and p_variant <> 'teams')
    or (p_mode = 'assassins' and p_variant <> 'assassins')
    or (p_mode = 'ffa' and p_variant <> 'ffa')
    or (p_mode = 'duel' and p_variant not in ('classic', 'control')) then
    raise exception 'Mode and variant do not match' using errcode = '22023';
  end if;
  if p_players is null
    or (p_mode = 'duel' and p_players <> 2)
    or (p_mode = 'teams' and p_players <> 4)
    or (p_mode = 'assassins' and p_players not between 3 and 6)
    or (p_mode = 'ffa' and p_players not between 2 and 4) then
    raise exception 'Invalid player count for mode' using errcode = '22023';
  end if;
  if p_scenario not in ('standard', 'blitz', 'fortress', 'overload')
    or p_size not in (7, 9, 11, 13)
    or coalesce(p_map, '') = ''
    or jsonb_typeof(coalesce(p_host_deck, '[]'::jsonb)) <> 'array'
    or jsonb_typeof(coalesce(p_seat_colors, '{}'::jsonb)) <> 'object' then
    raise exception 'Invalid lobby configuration' using errcode = '22023';
  end if;
  if p_mode = 'ffa' then
    select count(*) into v_color_count from jsonb_each_text(p_seat_colors);
    if v_color_count <> 1
      or not (p_seat_colors ? 'player')
      or p_seat_colors->>'player' not in ('lime', 'red', 'blue', 'orange') then
      raise exception 'Invalid initial FFA seat colors' using errcode = '22023';
    end if;
  elsif p_seat_colors <> '{}'::jsonb then
    raise exception 'Seat colors are only supported in FFA' using errcode = '22023';
  end if;

  if p_tournament_id is not null and not exists (
    select 1
    from public.tournaments t
    join public.tournament_entries e on e.tournament_id = t.id
    where t.id = p_tournament_id
      and t.status in ('open', 'live')
      and lower(e.user_email) = lower(v_email)
  ) then
    raise exception 'You must be registered in an open tournament to create its lobby.' using errcode = '42501';
  end if;

  if length(v_name) = 0 then v_name := split_part(v_email, '@', 1); end if;
  insert into public.matches (
    code,status,mode,variant,players,scenario,map,size,
    host_email,host_name,host_deck,seat_colors,turn_number,tournament_id
  ) values (
    p_code,'waiting',p_mode,p_variant,p_players,p_scenario,p_map,p_size,
    v_email,v_name,coalesce(p_host_deck,'[]'::jsonb),
    case when p_mode='ffa' then p_seat_colors else '{}'::jsonb end,
    1,p_tournament_id
  ) returning * into v_match;
  return v_match;
end;
$function$;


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
$function$;


CREATE OR REPLACE FUNCTION public.leave_authenticated_match_lobby(p_match_id uuid)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_match public.matches;
  v_side text;
  v_spectators jsonb;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'Match not found' using errcode = 'P0002';
  end if;

  if v_match.status = 'waiting' and lower(coalesce(v_match.host_email,'')) = v_email then
    update public.matches
    set status = 'finished', updated_at = now()
    where id = p_match_id
    returning * into v_match;
    return v_match;
  end if;

  if lower(coalesce(v_match.guest_email,'')) = v_email then v_side := 'bot';
  elsif lower(coalesce(v_match.ally_email,'')) = v_email then v_side := 'ally';
  elsif lower(coalesce(v_match.foe_email,'')) = v_email then v_side := 'foe';
  elsif lower(coalesce(v_match.p5_email,'')) = v_email then v_side := 'p5';
  elsif lower(coalesce(v_match.p6_email,'')) = v_email then v_side := 'p6';
  elsif lower(coalesce(v_match.host_email,'')) = v_email then v_side := 'player';
  end if;

  v_spectators := coalesce(v_match.spectators, '[]'::jsonb);
  select coalesce(jsonb_agg(s.value), '[]'::jsonb)
  into v_spectators
  from jsonb_array_elements(v_spectators) as s(value)
  where lower(coalesce(s.value->>'email','')) <> v_email;

  if v_match.status = 'waiting' and v_side is not null and v_side <> 'player' then
    update public.matches
    set guest_email = case when v_side='bot' then '' else guest_email end,
        guest_name = case when v_side='bot' then '' else guest_name end,
        guest_deck = case when v_side='bot' then '[]'::jsonb else guest_deck end,
        guest_ready = case when v_side='bot' then false else guest_ready end,
        ally_email = case when v_side='ally' then '' else ally_email end,
        ally_name = case when v_side='ally' then '' else ally_name end,
        ally_deck = case when v_side='ally' then '[]'::jsonb else ally_deck end,
        ally_ready = case when v_side='ally' then false else ally_ready end,
        foe_email = case when v_side='foe' then '' else foe_email end,
        foe_name = case when v_side='foe' then '' else foe_name end,
        foe_deck = case when v_side='foe' then '[]'::jsonb else foe_deck end,
        foe_ready = case when v_side='foe' then false else foe_ready end,
        p5_email = case when v_side='p5' then '' else p5_email end,
        p5_name = case when v_side='p5' then '' else p5_name end,
        p5_deck = case when v_side='p5' then '[]'::jsonb else p5_deck end,
        p5_ready = case when v_side='p5' then false else p5_ready end,
        p6_email = case when v_side='p6' then '' else p6_email end,
        p6_name = case when v_side='p6' then '' else p6_name end,
        p6_deck = case when v_side='p6' then '[]'::jsonb else p6_deck end,
        p6_ready = case when v_side='p6' then false else p6_ready end,
        seat_colors = case when v_match.mode='ffa' then coalesce(v_match.seat_colors,'{}'::jsonb) - v_side else v_match.seat_colors end,
        spectators = v_spectators,
        updated_at = now()
    where id = p_match_id
    returning * into v_match;
  elsif v_spectators is distinct from coalesce(v_match.spectators, '[]'::jsonb) then
    update public.matches
    set spectators = v_spectators, updated_at = now()
    where id = p_match_id
    returning * into v_match;
  end if;

  return v_match;
end;
$function$;


CREATE OR REPLACE FUNCTION public.add_authenticated_match_spectator(p_match_id uuid, p_display_name text)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_name text := left(trim(coalesce(p_display_name,'')),60);
  v_match public.matches;
  v_spectators jsonb;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_match from public.matches where id=p_match_id for update;
  if not found then raise exception 'Match not found' using errcode = 'P0002'; end if;

  if lower(coalesce(v_match.host_email,'')) = v_email
    or lower(coalesce(v_match.guest_email,'')) = v_email
    or lower(coalesce(v_match.ally_email,'')) = v_email
    or lower(coalesce(v_match.foe_email,'')) = v_email
    or lower(coalesce(v_match.p5_email,'')) = v_email
    or lower(coalesce(v_match.p6_email,'')) = v_email then
    return v_match;
  end if;

  v_spectators := coalesce(v_match.spectators,'[]'::jsonb);
  if exists (
    select 1 from jsonb_array_elements(v_spectators) s
    where lower(coalesce(s->>'email','')) = v_email
  ) then return v_match; end if;

  if jsonb_array_length(v_spectators) >= 12 then
    raise exception 'This match has reached its spectator limit' using errcode = '22023';
  end if;
  if length(v_name)=0 then v_name := split_part(v_email,'@',1); end if;

  update public.matches
  set spectators = v_spectators || jsonb_build_array(jsonb_build_object('email',v_email,'name',v_name)),
      updated_at = now()
  where id=p_match_id
  returning * into v_match;
  return v_match;
end;
$function$;


CREATE OR REPLACE FUNCTION public.manage_authenticated_match_bot(p_match_id uuid, p_action text, p_side text)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_match public.matches;
  v_email_col text;
  v_name_col text;
  v_deck_col text;
  v_ready_col text;
  v_colors jsonb;
  v_color text;
  v_side_index integer;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_action not in ('add','remove') or p_side not in ('bot','ally','foe','p5','p6') then
    raise exception 'Invalid bot operation' using errcode = '22023';
  end if;

  select * into v_match from public.matches where id=p_match_id for update;
  if not found then raise exception 'Match not found' using errcode = 'P0002'; end if;
  if v_match.status <> 'waiting' or lower(coalesce(v_match.host_email,'')) <> v_email then
    raise exception 'Only the host can manage bots in a waiting lobby' using errcode = '42501';
  end if;

  if p_side = 'bot' then v_side_index := 2;
  elsif p_side = 'ally' then v_side_index := 3;
  elsif p_side = 'foe' then v_side_index := 4;
  elsif p_side = 'p5' then v_side_index := 5;
  else v_side_index := 6;
  end if;
  if v_side_index > v_match.players then
    raise exception 'That seat does not exist in this lobby' using errcode = '22023';
  end if;
  if v_match.mode = 'duel' and p_side <> 'bot'
    or v_match.mode = 'teams' and p_side not in ('bot','ally','foe')
    or v_match.mode in ('assassins','ffa') and p_side not in ('bot','ally','foe','p5','p6') then
    raise exception 'That seat is not part of this match format' using errcode = '22023';
  end if;

  v_email_col := p_side || '_email';
  v_name_col := p_side || '_name';
  v_deck_col := p_side || '_deck';
  v_ready_col := p_side || '_ready';

  if p_action = 'add' then
    if coalesce(v_match.host_email,'') <> '' and p_side = 'player' then
      raise exception 'Invalid bot seat' using errcode = '22023';
    end if;
    if coalesce((to_jsonb(v_match)->>v_email_col),'') <> '' then
      raise exception 'That seat is already occupied' using errcode = '22023';
    end if;
    if v_match.mode = 'ffa' then
      v_colors := coalesce(v_match.seat_colors, '{}'::jsonb);
      select c into v_color
      from unnest(array['lime','red','blue','orange']) c
      where not exists (select 1 from jsonb_each_text(v_colors) e where e.value = c)
      limit 1;
      if v_color is null then raise exception 'No FFA color is available' using errcode = '22023'; end if;
      v_colors := v_colors || jsonb_build_object(p_side,v_color);
    else
      v_colors := coalesce(v_match.seat_colors, '{}'::jsonb);
    end if;

    update public.matches
    set guest_email = case when p_side='bot' then 'shokd-bot:bot' else guest_email end,
        guest_name = case when p_side='bot' then 'Practice Bot' else guest_name end,
        guest_deck = case when p_side='bot' then '[]'::jsonb else guest_deck end,
        guest_ready = case when p_side='bot' then true else guest_ready end,
        ally_email = case when p_side='ally' then 'shokd-bot:ally' else ally_email end,
        ally_name = case when p_side='ally' then 'Practice Bot' else ally_name end,
        ally_deck = case when p_side='ally' then '[]'::jsonb else ally_deck end,
        ally_ready = case when p_side='ally' then true else ally_ready end,
        foe_email = case when p_side='foe' then 'shokd-bot:foe' else foe_email end,
        foe_name = case when p_side='foe' then 'Practice Bot' else foe_name end,
        foe_deck = case when p_side='foe' then '[]'::jsonb else foe_deck end,
        foe_ready = case when p_side='foe' then true else foe_ready end,
        p5_email = case when p_side='p5' then 'shokd-bot:p5' else p5_email end,
        p5_name = case when p_side='p5' then 'Practice Bot' else p5_name end,
        p5_deck = case when p_side='p5' then '[]'::jsonb else p5_deck end,
        p5_ready = case when p_side='p5' then true else p5_ready end,
        p6_email = case when p_side='p6' then 'shokd-bot:p6' else p6_email end,
        p6_name = case when p_side='p6' then 'Practice Bot' else p6_name end,
        p6_deck = case when p_side='p6' then '[]'::jsonb else p6_deck end,
        p6_ready = case when p_side='p6' then true else p6_ready end,
        host_ready = false,
        guest_ready = case when p_side='bot' then true else false end,
        ally_ready = case when p_side='ally' then true else false end,
        foe_ready = case when p_side='foe' then true else false end,
        p5_ready = case when p_side='p5' then true else false end,
        p6_ready = case when p_side='p6' then true else false end,
        seat_colors = v_colors,
        updated_at = now()
    where id=p_match_id returning * into v_match;
  else
    if coalesce((to_jsonb(v_match)->>v_email_col),'') <> 'shokd-bot:' || p_side then
      raise exception 'That seat is not an AI bot' using errcode = '22023';
    end if;
    update public.matches
    set guest_email = case when p_side='bot' then '' else guest_email end,
        guest_name = case when p_side='bot' then '' else guest_name end,
        guest_deck = case when p_side='bot' then '[]'::jsonb else guest_deck end,
        guest_ready = case when p_side='bot' then false else guest_ready end,
        ally_email = case when p_side='ally' then '' else ally_email end,
        ally_name = case when p_side='ally' then '' else ally_name end,
        ally_deck = case when p_side='ally' then '[]'::jsonb else ally_deck end,
        ally_ready = case when p_side='ally' then false else ally_ready end,
        foe_email = case when p_side='foe' then '' else foe_email end,
        foe_name = case when p_side='foe' then '' else foe_name end,
        foe_deck = case when p_side='foe' then '[]'::jsonb else foe_deck end,
        foe_ready = case when p_side='foe' then false else foe_ready end,
        p5_email = case when p_side='p5' then '' else p5_email end,
        p5_name = case when p_side='p5' then '' else p5_name end,
        p5_deck = case when p_side='p5' then '[]'::jsonb else p5_deck end,
        p5_ready = case when p_side='p5' then false else p5_ready end,
        p6_email = case when p_side='p6' then '' else p6_email end,
        p6_name = case when p_side='p6' then '' else p6_name end,
        p6_deck = case when p_side='p6' then '[]'::jsonb else p6_deck end,
        p6_ready = case when p_side='p6' then false else p6_ready end,
        seat_colors = case when v_match.mode='ffa' then coalesce(v_match.seat_colors,'{}'::jsonb) - p_side else seat_colors end,
        host_ready = false,
        guest_ready = case when p_side='bot' then false else false end,
        ally_ready = case when p_side='ally' then false else ally_ready end,
        foe_ready = case when p_side='foe' then false else foe_ready end,
        p5_ready = case when p_side='p5' then false else p5_ready end,
        p6_ready = case when p_side='p6' then false else p6_ready end,
        updated_at = now()
    where id=p_match_id returning * into v_match;
  end if;
  return v_match;
end;
$function$;


CREATE OR REPLACE FUNCTION public.set_authenticated_match_ready(p_match_id uuid, p_ready boolean)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_match public.matches;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_match from public.matches where id=p_match_id for update;
  if not found then raise exception 'Match not found' using errcode = 'P0002'; end if;
  if v_match.status <> 'waiting' then raise exception 'Match is not waiting' using errcode = '22023'; end if;

  if lower(coalesce(v_match.host_email,'')) = v_email then
    update public.matches set host_ready=p_ready, updated_at=now() where id=p_match_id returning * into v_match;
  elsif lower(coalesce(v_match.guest_email,'')) = v_email then
    update public.matches set guest_ready=p_ready, updated_at=now() where id=p_match_id returning * into v_match;
  elsif lower(coalesce(v_match.ally_email,'')) = v_email then
    update public.matches set ally_ready=p_ready, updated_at=now() where id=p_match_id returning * into v_match;
  elsif lower(coalesce(v_match.foe_email,'')) = v_email then
    update public.matches set foe_ready=p_ready, updated_at=now() where id=p_match_id returning * into v_match;
  elsif lower(coalesce(v_match.p5_email,'')) = v_email then
    update public.matches set p5_ready=p_ready, updated_at=now() where id=p_match_id returning * into v_match;
  elsif lower(coalesce(v_match.p6_email,'')) = v_email then
    update public.matches set p6_ready=p_ready, updated_at=now() where id=p_match_id returning * into v_match;
  else
    raise exception 'Only a seated player can change readiness' using errcode = '42501';
  end if;
  return v_match;
end;
$function$;


CREATE OR REPLACE FUNCTION public.set_authenticated_match_seat_color(p_match_id uuid, p_color text)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_match public.matches;
  v_side text;
  v_colors jsonb;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_color is null or p_color not in ('lime','red','blue','orange') then
    raise exception 'Invalid FFA color' using errcode = '22023';
  end if;

  select * into v_match from public.matches where id=p_match_id for update;
  if not found then raise exception 'Match not found' using errcode = 'P0002'; end if;
  if v_match.status <> 'waiting' or v_match.mode <> 'ffa' then
    raise exception 'Colors can only be changed in a waiting FFA lobby' using errcode = '22023';
  end if;

  if lower(coalesce(v_match.host_email,'')) = v_email then v_side := 'player';
  elsif lower(coalesce(v_match.guest_email,'')) = v_email then v_side := 'bot';
  elsif lower(coalesce(v_match.ally_email,'')) = v_email then v_side := 'ally';
  elsif lower(coalesce(v_match.foe_email,'')) = v_email then v_side := 'foe';
  elsif lower(coalesce(v_match.p5_email,'')) = v_email then v_side := 'p5';
  elsif lower(coalesce(v_match.p6_email,'')) = v_email then v_side := 'p6';
  else raise exception 'Only a seated player can choose a color' using errcode = '42501';
  end if;

  v_colors := coalesce(v_match.seat_colors, '{}'::jsonb);
  if exists (
    select 1 from jsonb_each_text(v_colors) e
    where e.key <> v_side and e.value = p_color
  ) then
    raise exception 'That color is already taken' using errcode = '22023';
  end if;

  update public.matches
  set seat_colors = v_colors || jsonb_build_object(v_side,p_color),
      updated_at = now()
  where id=p_match_id
  returning * into v_match;
  return v_match;
end;
$function$;


CREATE OR REPLACE FUNCTION public.start_authenticated_match(p_match_id uuid, p_initial_state jsonb)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_match public.matches;
  v_state jsonb;
  v_seated integer;
  v_required integer;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_initial_state) <> 'object'
    or length(p_initial_state::text) > 1000000
    or coalesce(p_initial_state->>'turn','') <> 'player'
    or coalesce((p_initial_state->>'turnNumber')::integer,0) <> 1 then
    raise exception 'Invalid initial game state' using errcode = '22023';
  end if;

  select * into v_match from public.matches where id=p_match_id for update;
  if not found then raise exception 'Match not found' using errcode = 'P0002'; end if;
  if lower(coalesce(v_match.host_email,'')) <> v_email then
    raise exception 'Only the host can start this match' using errcode = '42501';
  end if;
  if v_match.status <> 'waiting' then
    raise exception 'Match is not waiting to start' using errcode = '22023';
  end if;

  v_required := v_match.players;
  v_seated :=
    (case when coalesce(v_match.host_email,'') <> '' then 1 else 0 end) +
    (case when coalesce(v_match.guest_email,'') <> '' then 1 else 0 end) +
    (case when coalesce(v_match.ally_email,'') <> '' then 1 else 0 end) +
    (case when coalesce(v_match.foe_email,'') <> '' then 1 else 0 end) +
    (case when coalesce(v_match.p5_email,'') <> '' then 1 else 0 end) +
    (case when coalesce(v_match.p6_email,'') <> '' then 1 else 0 end);

  if v_seated <> v_required then
    raise exception 'Every seat must be filled before starting' using errcode = '22023';
  end if;
  if not v_match.host_ready or not v_match.guest_ready
    or (v_match.players >= 3 and not v_match.ally_ready)
    or (v_match.players >= 4 and not v_match.foe_ready)
    or (v_match.players >= 5 and not v_match.p5_ready)
    or (v_match.players >= 6 and not v_match.p6_ready) then
    raise exception 'Every player must be ready before starting' using errcode = '22023';
  end if;

  v_state := jsonb_set(p_initial_state, '{seq}', '0'::jsonb, true);
  update public.matches
  set status='active',
      game_state=v_state,
      turn_number=1,
      winner_email=null,
      updated_at=now()
  where id=p_match_id
  returning * into v_match;
  return v_match;
end;
$function$;


CREATE OR REPLACE FUNCTION public.submit_authenticated_match_state(p_match_id uuid, p_expected_seq bigint, p_state jsonb)
 RETURNS public.matches
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_email text := private.current_user_email();
  v_match public.matches;
  v_previous jsonb;
  v_previous_seq bigint;
  v_new_seq bigint;
  v_previous_turn text;
  v_turn_email text;
  v_next_turn_email text;
  v_winner text;
  v_winner_email text;
  v_new_turn_number integer;
  v_old_turn_number integer;
begin
  if auth.uid() is null or v_email is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_expected_seq is null
    or jsonb_typeof(p_state) <> 'object'
    or length(p_state::text) > 1000000
    or coalesce(p_state->>'turn','') not in ('player','bot','ally','foe','p5','p6')
    or coalesce(p_state->>'turnNumber','') !~ '^[0-9]+$'
    or coalesce(p_state->>'seq','') !~ '^[0-9]+$' then
    raise exception 'Invalid game state payload' using errcode = '22023';
  end if;

  select * into v_match from public.matches where id=p_match_id for update;
  if not found then raise exception 'Match not found' using errcode = 'P0002'; end if;
  if v_match.status <> 'active' then
    raise exception 'Match is not active' using errcode = '22023';
  end if;

  v_previous := coalesce(v_match.game_state,'{}'::jsonb);
  v_previous_seq := coalesce((v_previous->>'seq')::bigint,0);
  v_new_seq := (p_state->>'seq')::bigint;
  if p_expected_seq <> v_previous_seq or v_new_seq <> v_previous_seq + 1 then
    raise exception 'This game state is out of date; refresh before submitting another move' using errcode = '40001';
  end if;

  v_previous_turn := v_previous->>'turn';
  v_turn_email := case v_previous_turn
    when 'player' then v_match.host_email
    when 'bot' then v_match.guest_email
    when 'ally' then v_match.ally_email
    when 'foe' then v_match.foe_email
    when 'p5' then v_match.p5_email
    when 'p6' then v_match.p6_email
    else null
  end;
  if coalesce(v_turn_email,'') = '' then
    raise exception 'The current turn has no assigned seat' using errcode = '22023';
  end if;
  if lower(v_turn_email) like 'shokd-bot:%' then
    if lower(coalesce(v_match.host_email,'')) <> v_email then
      raise exception 'Only the host can advance an AI-controlled turn' using errcode = '42501';
    end if;
  elsif lower(v_turn_email) <> v_email then
    raise exception 'It is not your turn' using errcode = '42501';
  end if;

  v_next_turn_email := case p_state->>'turn'
    when 'player' then v_match.host_email
    when 'bot' then v_match.guest_email
    when 'ally' then v_match.ally_email
    when 'foe' then v_match.foe_email
    when 'p5' then v_match.p5_email
    when 'p6' then v_match.p6_email
    else null
  end;
  v_winner := nullif(p_state->>'winner','');
  if v_winner is null and coalesce(v_next_turn_email,'') = '' then
    raise exception 'Next turn does not belong to a seated player' using errcode = '22023';
  end if;

  v_old_turn_number := coalesce((v_previous->>'turnNumber')::integer,v_match.turn_number);
  v_new_turn_number := (p_state->>'turnNumber')::integer;
  if v_new_turn_number < v_old_turn_number or v_new_turn_number > v_old_turn_number + 1 then
    raise exception 'Invalid turn progression' using errcode = '22023';
  end if;

  v_winner_email := null;
  if v_winner is not null then
    v_winner_email := case v_winner
      when 'player' then v_match.host_email
      when 'bot' then v_match.guest_email
      when 'ally' then v_match.ally_email
      when 'foe' then v_match.foe_email
      when 'p5' then v_match.p5_email
      when 'p6' then v_match.p6_email
      else null
    end;
    if coalesce(v_winner_email,'') = '' then
      raise exception 'Winner does not match a seated player' using errcode = '22023';
    end if;
  end if;

  update public.matches
  set game_state=p_state,
      turn_number=v_new_turn_number,
      status=case when v_winner is null then 'active' else 'finished' end,
      winner_email=v_winner_email,
      updated_at=now()
  where id=p_match_id
  returning * into v_match;
  return v_match;
end;
$function$;


CREATE OR REPLACE FUNCTION public.get_match_lobby_preview(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.match_lobby_preview(m)
  from public.matches m
  where upper(m.code) = upper(regexp_replace(coalesce(p_code,''), '[^A-Z0-9]', '', 'g'))
  order by m.created_at desc
  limit 1
$function$;


CREATE OR REPLACE FUNCTION public.list_open_match_lobby_previews()
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.match_lobby_preview(m)
  from public.matches m
  where m.status = 'waiting'
  order by m.created_at desc
  limit 30
$function$;


REVOKE ALL ON FUNCTION private.match_lobby_preview(public.matches) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_authenticated_match_lobby(text,text,text,integer,text,text,integer,text,jsonb,jsonb,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_authenticated_match_lobby(text,text,text,integer,text,text,integer,text,jsonb,jsonb,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.join_authenticated_match_seat(uuid,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_authenticated_match_seat(uuid,text,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.leave_authenticated_match_lobby(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_authenticated_match_lobby(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.add_authenticated_match_spectator(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_authenticated_match_spectator(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.manage_authenticated_match_bot(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_authenticated_match_bot(uuid,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.set_authenticated_match_ready(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_authenticated_match_ready(uuid,boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.set_authenticated_match_seat_color(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_authenticated_match_seat_color(uuid,text) TO authenticated;
REVOKE ALL ON FUNCTION public.start_authenticated_match(uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_authenticated_match(uuid,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_authenticated_match_state(uuid,bigint,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_authenticated_match_state(uuid,bigint,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.get_match_lobby_preview(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_match_lobby_preview(text) TO authenticated;
REVOKE ALL ON FUNCTION public.list_open_match_lobby_previews() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_open_match_lobby_previews() TO authenticated;
