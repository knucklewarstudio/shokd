-- Server-authoritative online duel lifecycle.
-- Clients never write game_state or read opponent hidden hands/deck order.

create or replace function public.start_online_duel(
  p_match_id uuid,
  p_user_id uuid,
  p_game_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_email text;
begin
  if p_match_id is null or p_user_id is null or p_game_state is null or jsonb_typeof(p_game_state) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'MATCH_USER_AND_STATE_REQUIRED';
  end if;

  select lower(btrim(email)) into v_email
  from public.profiles where id = p_user_id;
  if v_email is null then
    raise exception using errcode = '42501', message = 'CALLER_PROFILE_NOT_FOUND';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_NOT_FOUND';
  end if;
  if v_match.mode <> 'duel' or v_match.variant not in ('classic', 'control') then
    raise exception using errcode = 'P0001', message = 'MATCH_MODE_UNSUPPORTED';
  end if;
  if v_match.status <> 'waiting' then
    raise exception using errcode = 'P0001', message = 'MATCH_NOT_WAITING';
  end if;
  if lower(coalesce(v_match.host_email, '')) <> v_email then
    raise exception using errcode = '42501', message = 'ONLY_HOST_CAN_START';
  end if;
  if nullif(lower(btrim(coalesce(v_match.guest_email, ''))), '') is null
     or lower(v_match.guest_email) = lower(v_match.host_email) then
    raise exception using errcode = 'P0001', message = 'MATCH_PARTICIPANTS_INVALID';
  end if;
  if not v_match.host_ready or not v_match.guest_ready then
    raise exception using errcode = 'P0001', message = 'PLAYERS_NOT_READY';
  end if;
  if coalesce(p_game_state->>'serverAuthority', '') <> 'supabase-v1'
     or coalesce(p_game_state->>'mode', '') <> 'online'
     or coalesce(p_game_state->>'variant', '') <> v_match.variant
     or coalesce(p_game_state->>'turn', '') <> 'player'
     or p_game_state->>'winner' is not null
     or coalesce((p_game_state->>'seq')::integer, -1) <> 0
     or jsonb_typeof(p_game_state->'sides') is distinct from 'array'
     or not (coalesce(p_game_state->'sides', '[]'::jsonb) ? 'player')
     or not (coalesce(p_game_state->'sides', '[]'::jsonb) ? 'bot') then
    raise exception using errcode = '22023', message = 'INITIAL_GAME_STATE_INVALID';
  end if;

  update public.matches
  set status = 'active', game_state = p_game_state, turn_number = 1,
      winner_email = null
  where id = p_match_id;

  return jsonb_build_object('started', true, 'match_id', p_match_id);
end;
$$;

create or replace function public.commit_online_duel_action(
  p_match_id uuid,
  p_user_id uuid,
  p_expected_seq integer,
  p_next_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_email text;
  v_current_seq integer;
  v_next_seq integer;
  v_winner_side text;
  v_winner_email text;
begin
  if p_match_id is null or p_user_id is null or p_expected_seq is null
     or p_expected_seq < 0 or p_next_state is null
     or jsonb_typeof(p_next_state) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'ACTION_COMMIT_INPUT_INVALID';
  end if;

  select lower(btrim(email)) into v_email
  from public.profiles where id = p_user_id;
  if v_email is null then
    raise exception using errcode = '42501', message = 'CALLER_PROFILE_NOT_FOUND';
  end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_NOT_FOUND';
  end if;
  if v_match.status <> 'active' or v_match.mode <> 'duel'
     or v_match.variant not in ('classic', 'control') then
    raise exception using errcode = 'P0001', message = 'MATCH_NOT_ACTIVE';
  end if;
  if coalesce(v_match.game_state->>'serverAuthority', '') <> 'supabase-v1' then
    raise exception using errcode = 'P0001', message = 'MATCH_NOT_SERVER_AUTHORITY';
  end if;
  if v_email is distinct from lower(v_match.host_email)
     and v_email is distinct from lower(v_match.guest_email) then
    raise exception using errcode = '42501', message = 'CALLER_NOT_PARTICIPANT';
  end if;

  v_current_seq := coalesce((v_match.game_state->>'seq')::integer, 0);
  if v_current_seq <> p_expected_seq then
    raise exception using errcode = '40001', message = 'MATCH_STATE_CONFLICT';
  end if;
  v_next_seq := coalesce((p_next_state->>'seq')::integer, -1);
  if v_next_seq <> p_expected_seq + 1
     or coalesce(p_next_state->>'serverAuthority', '') <> 'supabase-v1'
     or coalesce(p_next_state->>'mode', '') <> 'online'
     or coalesce(p_next_state->>'variant', '') <> v_match.variant
     or coalesce(p_next_state->>'turn', '') not in ('player', 'bot')
     or jsonb_typeof(p_next_state->'sides') is distinct from 'array'
     or not (coalesce(p_next_state->'sides', '[]'::jsonb) ? 'player')
     or not (coalesce(p_next_state->'sides', '[]'::jsonb) ? 'bot') then
    raise exception using errcode = '22023', message = 'NEXT_GAME_STATE_INVALID';
  end if;

  v_winner_side := nullif(p_next_state->>'winner', '');
  if v_winner_side is not null and v_winner_side not in ('player', 'bot') then
    raise exception using errcode = '22023', message = 'MATCH_WINNER_INVALID';
  end if;
  if v_winner_side = 'player' then
    v_winner_email := lower(v_match.host_email);
  elsif v_winner_side = 'bot' then
    v_winner_email := lower(v_match.guest_email);
  else
    v_winner_email := null;
  end if;

  update public.matches
  set game_state = p_next_state,
      turn_number = greatest(coalesce((p_next_state->>'turnNumber')::integer, turn_number), 1),
      status = case when v_winner_side is null then 'active' else 'finished' end,
      winner_email = v_winner_email
  where id = p_match_id;

  return jsonb_build_object(
    'committed', true,
    'match_id', p_match_id,
    'seq', v_next_seq,
    'finished', v_winner_side is not null
  );
end;
$$;

revoke all on function public.start_online_duel(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.start_online_duel(uuid, uuid, jsonb) to service_role;
revoke all on function public.commit_online_duel_action(uuid, uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.commit_online_duel_action(uuid, uuid, integer, jsonb) to service_role;

-- A participant SELECT policy on the raw row would expose both players' hands
-- and draw-pile order inside game_state. All match reads/writes now go through
-- authenticated Edge Functions that return a player-specific projection.
revoke select, insert, update, delete on public.matches from PUBLIC, anon, authenticated;
grant select, insert, update, delete on public.matches to service_role;
