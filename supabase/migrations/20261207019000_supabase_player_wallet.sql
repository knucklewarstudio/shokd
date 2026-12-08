-- Server-authoritative player wallet, achievement rewards, crates, and pack purchases.
-- Existing balances are deliberately not overwritten by this migration.
-- The admin import/reconciliation step must happen before the new wallet is treated as authoritative.

create or replace function public.claim_achievement_reward(
  p_achievement_id text,
  p_card_set text default 'core'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_claim public.achievement_claims%rowtype;
  v_credits integer;
  v_expected_set text;
begin
  select lower(u.email) into v_email
  from auth.users u where u.id = auth.uid();

  if v_email is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;
  if p_achievement_id not in (
    'first_discharge','grid_veteran','live_wire','relay_runner','silent_contract',
    'brownout','overclocked','duelist','deck_architect','connected_circuit',
    'collector','scrap_heap','workshop_foreman','map_roamer','cartographer',
    'starfarer','deep_space_explorer'
  ) then
    raise exception using errcode = '22023', message = 'Invalid achievement';
  end if;
  v_expected_set := case
    when p_achievement_id in ('scrap_heap','workshop_foreman') then 'robots'
    when p_achievement_id in ('starfarer','deep_space_explorer') then 'tothestars'
    else 'core'
  end;
  if coalesce(nullif(p_card_set, ''), 'core') <> v_expected_set then
    raise exception using errcode = '22023', message = 'Invalid achievement crate set';
  end if;

  insert into public.achievement_claims (owner_id, user_email, achievement_id, card_set, crate_opened)
  values (auth.uid(), v_email, p_achievement_id, coalesce(nullif(p_card_set, ''), 'core'), false)
  on conflict (user_email, achievement_id) do nothing
  returning * into v_claim;

  if not found then
    select credits into v_credits from public.profiles where id = auth.uid();
    return jsonb_build_object('already_claimed', true, 'credits', coalesce(v_credits, 0));
  end if;

  update public.profiles
  set credits = credits + 100, updated_at = now()
  where id = auth.uid()
  returning credits into v_credits;

  if not found then
    raise exception using errcode = 'P0002', message = 'Player profile not found';
  end if;

  return jsonb_build_object(
    'already_claimed', false,
    'claim', jsonb_build_object(
      'id', v_claim.id,
      'achievement_id', v_claim.achievement_id,
      'card_set', v_claim.card_set,
      'crate_opened', v_claim.crate_opened
    ),
    'credits', v_credits
  );
end;
$$;

create or replace function public.purchase_player_pack(p_pack_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_credits integer;
  v_cost integer;
  v_card_set text;
  v_pulls integer;
  v_card_ids text[];
  v_card_id text;
begin
  select lower(u.email) into v_email
  from auth.users u where u.id = auth.uid();
  if v_email is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  case p_pack_id
    when 'spark' then v_cost := 100; v_card_set := 'core'; v_pulls := 1;
    when 'surge' then v_cost := 250; v_card_set := 'core'; v_pulls := 3;
    when 'grid' then v_cost := 450; v_card_set := 'core'; v_pulls := 5;
    when 'robots' then v_cost := 300; v_card_set := 'robots'; v_pulls := 2;
    when 'holiday' then v_cost := 150; v_card_set := 'holiday'; v_pulls := 2;
    else
      if p_pack_id like 'set:%' then
        v_card_set := substring(p_pack_id from 5);
        select crate_cost::integer, crate_pulls into v_cost, v_pulls
        from public.card_sets where key = v_card_set and is_active = true;
      end if;
  end case;

  if v_cost is null or v_card_set is null or v_pulls is null then
    raise exception using errcode = '22023', message = 'Unknown or inactive pack';
  end if;

  select credits into v_credits
  from public.profiles where id = auth.uid() for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Player profile not found';
  end if;
  if v_credits < v_cost then
    raise exception using errcode = '22023', message = 'Not enough credits';
  end if;

  select array_agg(candidate.card_id) into v_card_ids
  from (
    select ci.card_id
    from public.card_info ci
    where ci.set = v_card_set
      and (
        v_card_set <> 'core'
        or ci.card_id = any(array[
          'fluxrunner','embercell','glazier','nullfield','ionarc',
          'microcell','turbine','rallypoint','dampen'
        ]::text[])
        or exists (
          select 1 from public.card_sets cs
          where cs.key = ci.set and cs.in_collector_pool = true
        )
      )
      and not exists (
        select 1 from public.card_unlocks cu
        where cu.owner_id = auth.uid() and cu.card_id = ci.card_id
      )
    order by random()
    limit v_pulls
  ) candidate;

  if coalesce(cardinality(v_card_ids), 0) = 0 then
    raise exception using errcode = '22023', message = 'Every card in this set is already unlocked';
  end if;

  foreach v_card_id in array v_card_ids loop
    insert into public.card_unlocks (owner_id, user_email, card_id)
    values (auth.uid(), v_email, v_card_id);
  end loop;

  update public.profiles
  set credits = credits - v_cost, updated_at = now()
  where id = auth.uid()
  returning credits into v_credits;

  return jsonb_build_object('credits', v_credits, 'card_ids', to_jsonb(v_card_ids), 'count', cardinality(v_card_ids));
end;
$$;

create or replace function public.open_player_crate(p_claim_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_claim public.achievement_claims%rowtype;
  v_card_id text;
begin
  select lower(u.email) into v_email
  from auth.users u where u.id = auth.uid();
  if v_email is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  select * into v_claim
  from public.achievement_claims
  where id = p_claim_id and owner_id = auth.uid()
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Crate not found';
  end if;
  if v_claim.crate_opened then
    raise exception using errcode = '22023', message = 'Crate already opened';
  end if;

  select ci.card_id into v_card_id
  from public.card_info ci
  where ci.set = v_claim.card_set
    and (
      v_claim.card_set <> 'core'
      or ci.card_id = any(array[
        'fluxrunner','embercell','glazier','nullfield','ionarc',
        'microcell','turbine','rallypoint','dampen'
      ]::text[])
      or exists (
        select 1 from public.card_sets cs
        where cs.key = ci.set and cs.in_collector_pool = true
      )
    )
    and not exists (
      select 1 from public.card_unlocks cu
      where cu.owner_id = auth.uid() and cu.card_id = ci.card_id
    )
  order by random()
  limit 1;

  if v_card_id is not null then
    insert into public.card_unlocks (owner_id, user_email, card_id)
    values (auth.uid(), v_email, v_card_id);
  end if;

  update public.achievement_claims
  set crate_opened = true, card_id = v_card_id
  where id = p_claim_id;

  return jsonb_build_object('card_id', v_card_id, 'crate_opened', true);
end;
$$;

revoke all on function public.claim_achievement_reward(text, text) from public, anon;
revoke all on function public.purchase_player_pack(text) from public, anon;
revoke all on function public.open_player_crate(uuid) from public, anon;
grant execute on function public.claim_achievement_reward(text, text) to authenticated;
grant execute on function public.purchase_player_pack(integer, text, text[]) to authenticated;
grant execute on function public.open_player_crate(uuid, text) to authenticated;
