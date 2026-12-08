-- Correct the guest-seat field mapping used when removing a Practice Bot.
-- No player or match data is changed by replacing this function definition.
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
  if p_action = 'add' and v_match.tournament_id is not null then
    raise exception 'Practice bots are not available in tournament lobbies' using errcode = '22023';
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

  v_email_col := case when p_side = 'bot' then 'guest_email' else p_side || '_email' end;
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
$function$;;

