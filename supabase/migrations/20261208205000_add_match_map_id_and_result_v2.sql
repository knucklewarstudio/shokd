alter table public.match_results
  add column if not exists map_id text;

create or replace function public.record_authenticated_match_result_v2(
  p_opponent_email text default null,
  p_opponent_name text default null,
  p_teammate_emails jsonb default '[]'::jsonb,
  p_units_destroyed integer default 0,
  p_won boolean default false,
  p_mode text default 'solo',
  p_scenario text default 'standard',
  p_difficulty text default 'normal',
  p_turns integer default 0,
  p_variant text default 'classic',
  p_map_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user auth.users%rowtype;
  v_profile public.profiles%rowtype;
  v_result public.match_results%rowtype;
  v_won boolean := coalesce(p_won,false);
  v_streak integer;
  v_teammates jsonb := coalesce(p_teammate_emails,'[]'::jsonb);
begin
  if auth.uid() is null then
    raise exception using errcode='42501',message='AUTHENTICATION_REQUIRED';
  end if;
  if jsonb_typeof(v_teammates)<>'array' then
    raise exception using errcode='22023',message='TEAMMATES_MUST_BE_AN_ARRAY';
  end if;
  if coalesce(p_units_destroyed,0)<0 or coalesce(p_units_destroyed,0)>1000000
     or coalesce(p_turns,0)<0 or coalesce(p_turns,0)>1000000 then
    raise exception using errcode='22023',message='INVALID_MATCH_STATISTICS';
  end if;
  if coalesce(length(p_mode),0)>40 or coalesce(length(p_variant),0)>40
     or coalesce(length(p_scenario),0)>80 or coalesce(length(p_difficulty),0)>40
     or coalesce(length(p_opponent_email),0)>320 or coalesce(length(p_opponent_name),0)>120
     or coalesce(length(p_map_id),0)>160 then
    raise exception using errcode='22023',message='MATCH_FIELD_TOO_LONG';
  end if;
  select * into v_user from auth.users where id=auth.uid();
  if not found or v_user.email is null then
    raise exception using errcode='42501',message='AUTHENTICATED_EMAIL_REQUIRED';
  end if;
  select * into v_profile from public.profiles where id=auth.uid() for update;
  if not found then
    raise exception using errcode='P0002',message='PROFILE_NOT_FOUND';
  end if;

  insert into public.match_results(
    player_email,player_name,opponent_email,opponent_name,teammate_emails,
    won,mode,variant,scenario,difficulty,turns,units_destroyed,map_id
  )
  values(
    lower(v_user.email),
    coalesce(nullif(v_profile.display_name,''),split_part(v_user.email,'@',1)),
    nullif(lower(btrim(coalesce(p_opponent_email,''))),''),
    nullif(btrim(coalesce(p_opponent_name,'')),''),
    v_teammates,v_won,coalesce(nullif(p_mode,''),'solo'),
    coalesce(nullif(p_variant,''),'classic'),coalesce(nullif(p_scenario,''),'standard'),
    coalesce(nullif(p_difficulty,''),'normal'),coalesce(p_turns,0),
    coalesce(p_units_destroyed,0),nullif(btrim(coalesce(p_map_id,'')),'')
  ) returning * into v_result;

  v_streak:=case when v_won then coalesce(v_profile.streak,0)+1 else 0 end;
  update public.profiles
  set games=games+1,
      wins=wins+case when v_won then 1 else 0 end,
      losses=losses+case when v_won then 0 else 1 end,
      streak=v_streak,
      best_streak=greatest(best_streak,v_streak),
      updated_at=now()
  where id=auth.uid();

  return jsonb_build_object(
    'match_result_id',v_result.id,
    'games',v_profile.games+1,
    'wins',v_profile.wins+case when v_won then 1 else 0 end,
    'losses',v_profile.losses+case when v_won then 0 else 1 end,
    'streak',v_streak,
    'best_streak',greatest(v_profile.best_streak,v_streak)
  );
end;
$function$;

revoke all on function public.record_authenticated_match_result_v2(text,text,jsonb,integer,boolean,text,text,text,integer,text,text) from public, anon;
grant execute on function public.record_authenticated_match_result_v2(text,text,jsonb,integer,boolean,text,text,text,integer,text,text) to authenticated;
