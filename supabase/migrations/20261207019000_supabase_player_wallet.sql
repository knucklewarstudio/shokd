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

create or replace function public.purchase_player_pack(
  p_pack_id text,
  p_card_ids text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_credits integer;
  v_card_id text;
  v_count integer := 0;
  v_rows integer;
  v_cost integer;
  v_card_set text;
  v_pulls integer;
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
        select crate_cost::integer, crate_pulls
          into v_cost, v_pulls
        from public.card_sets
        where key = v_card_set and is_active = true;
      end if;
  end case;

  if v_cost is null or v_card_set is null or v_pulls is null then
    raise exception using errcode = '22023', message = 'Unknown or inactive pack';
  end if;
  if p_card_ids is null or cardinality(p_card_ids) < 1 or cardinality(p_card_ids) > v_pulls then
    raise exception using errcode = '22023', message = 'Invalid pack contents';
  end if;
  if (select count(distinct x) from unnest(p_card_ids) x) <> cardinality(p_card_ids) then
    raise exception using errcode = '22023', message = 'Pack contains duplicate cards';
  end if;

  select credits into v_credits
  from public.profiles where id = auth.uid() for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Player profile not found';
  end if;
  if v_credits < v_cost then
    raise exception using errcode = '22023', message = 'Not enough credits';
  end if;

  foreach v_card_id in array p_card_ids loop
    if not exists (
      select 1 from public.card_info ci
      where ci.card_id = v_card_id
        and ci.set = v_card_set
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
    ) then
      raise exception using errcode = '22023', message = 'Card is not part of this pack';
    end if;

    insert into public.card_unlocks (owner_id, user_email, card_id)
    values (auth.uid(), v_email, v_card_id)
    on conflict (user_email, card_id) do nothing;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception using errcode = '23505', message = 'Card is already unlocked';
    end if;
    v_count := v_count + 1;
  end loop;

  update public.profiles
  set credits = credits - v_cost, updated_at = now()
  where id = auth.uid()
  returning credits into v_credits;

  return jsonb_build_object('credits', v_credits, 'card_ids', to_jsonb(p_card_ids), 'count', v_count);
end;
$$;

create or replace function public.open_player_crate(
  p_claim_id uuid,
  p_card_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_claim public.achievement_claims%rowtype;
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

  if p_card_id is not null then
    if not exists (
      select 1 from public.card_info ci
      where ci.card_id = p_card_id and ci.set = v_claim.card_set
    ) then
      raise exception using errcode = '22023', message = 'Card does not belong to this crate';
    end if;
    insert into public.card_unlocks (owner_id, user_email, card_id)
    values (auth.uid(), v_email, p_card_id)
    on conflict (user_email, card_id) do nothing;
    if not found then
      raise exception using errcode = '23505', message = 'Card is already unlocked';
    end if;
  end if;

  update public.achievement_claims
  set crate_opened = true, card_id = p_card_id
  where id = p_claim_id;

  return jsonb_build_object('card_id', p_card_id, 'crate_opened', true);
end;
$$;

revoke all on function public.claim_achievement_reward(text, text) from public, anon;
revoke all on function public.purchase_player_pack(text, text[]) from public, anon;
revoke all on function public.open_player_crate(uuid, text) from public, anon;
grant execute on function public.claim_achievement_reward(text, text) to authenticated;
grant execute on function public.purchase_player_pack(integer, text, text[]) to authenticated;
grant execute on function public.open_player_crate(uuid, text) to authenticated;
