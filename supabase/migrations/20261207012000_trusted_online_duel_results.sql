-- Record online duel results from a verified Supabase Auth identity.
-- The match row is server-owned; this RPC never accepts a caller-supplied winner
-- or statistics payload. The legacy_id ledger makes retries safe.

create or replace function public.record_online_duel_result(
  p_match_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_caller_email text;
  v_host_email text;
  v_guest_email text;
  v_winner_email text;
  v_profile public.profiles%rowtype;
  v_opponent_email text;
  v_opponent_name text;
  v_won boolean;
  v_ledger_key text;
  v_result_id uuid;
  v_recorded integer := 0;
begin
  if p_match_id is null or p_user_id is null then
    raise exception using errcode = '22023', message = 'MATCH_AND_USER_REQUIRED';
  end if;

  select * into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_NOT_FOUND';
  end if;
  if v_match.status <> 'finished' then
    raise exception using errcode = 'P0001', message = 'MATCH_NOT_FINISHED';
  end if;
  if v_match.mode <> 'duel' then
    raise exception using errcode = 'P0001', message = 'MATCH_MODE_UNSUPPORTED';
  end if;

  v_host_email := nullif(lower(btrim(coalesce(v_match.host_email, ''))), '');
  v_guest_email := nullif(lower(btrim(coalesce(v_match.guest_email, ''))), '');
  v_winner_email := nullif(lower(btrim(coalesce(v_match.winner_email, ''))), '');

  if v_host_email is null or v_guest_email is null or v_host_email = v_guest_email then
    raise exception using errcode = 'P0001', message = 'MATCH_PARTICIPANTS_INVALID';
  end if;
  if v_winner_email is null or v_winner_email not in (v_host_email, v_guest_email) then
    raise exception using errcode = 'P0001', message = 'MATCH_WINNER_INVALID';
  end if;

  select lower(btrim(email)) into v_caller_email
  from public.profiles
  where id = p_user_id;

  if v_caller_email is null then
    raise exception using errcode = '42501', message = 'CALLER_PROFILE_NOT_FOUND';
  end if;
  if v_caller_email not in (v_host_email, v_guest_email) then
    raise exception using errcode = '42501', message = 'CALLER_NOT_PARTICIPANT';
  end if;

  -- Lock all existing player profiles in stable order. A bot seat has no profile
  -- and therefore receives no player record or progression.
  perform 1
  from public.profiles p
  where lower(p.email) in (v_host_email, v_guest_email)
  order by p.id
  for update;

  for v_profile in
    select p.*
    from public.profiles p
    where lower(p.email) in (v_host_email, v_guest_email)
    order by p.id
  loop
    if lower(v_profile.email) = v_host_email then
      v_opponent_email := v_guest_email;
      v_opponent_name := coalesce(
        nullif(btrim(v_match.guest_name), ''),
        split_part(v_guest_email, '@', 1)
      );
    else
      v_opponent_email := v_host_email;
      v_opponent_name := coalesce(
        nullif(btrim(v_match.host_name), ''),
        split_part(v_host_email, '@', 1)
      );
    end if;

    v_won := lower(v_profile.email) = v_winner_email;
    v_ledger_key := 'online-duel:' || v_match.id::text || ':' || v_profile.id::text;
    v_result_id := null;

    insert into public.match_results (
      legacy_id,
      player_email,
      player_name,
      opponent_email,
      opponent_name,
      teammate_emails,
      won,
      mode,
      variant,
      scenario,
      difficulty,
      turns,
      units_destroyed
    ) values (
      v_ledger_key,
      lower(v_profile.email),
      coalesce(nullif(btrim(v_profile.display_name), ''), split_part(v_profile.email, '@', 1)),
      v_opponent_email,
      v_opponent_name,
      '[]'::jsonb,
      v_won,
      'online',
      v_match.variant,
      v_match.scenario,
      'normal',
      greatest(coalesce(v_match.turn_number, 0), 0),
      0
    )
    on conflict (legacy_id) do nothing
    returning id into v_result_id;

    if v_result_id is not null then
      update public.profiles
      set games = games + 1,
          wins = wins + case when v_won then 1 else 0 end,
          losses = losses + case when v_won then 0 else 1 end,
          streak = case when v_won then streak + 1 else 0 end,
          best_streak = greatest(best_streak, case when v_won then streak + 1 else 0 end)
      where id = v_profile.id;

      v_recorded := v_recorded + 1;
    end if;
  end loop;

  if v_recorded = 0 then
    return jsonb_build_object(
      'recorded', true,
      'duplicate', true,
      'match_id', v_match.id,
      'players_recorded', 0
    );
  end if;

  return jsonb_build_object(
    'recorded', true,
    'duplicate', false,
    'match_id', v_match.id,
    'players_recorded', v_recorded
  );
end;
$$;

revoke all on function public.record_online_duel_result(uuid, uuid) from public, anon, authenticated;
grant execute on function public.record_online_duel_result(uuid, uuid) to service_role;
