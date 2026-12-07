-- Only matches initialized and advanced by the Supabase game engine may award stats.
-- Keep the original ledger implementation private and expose a guarded wrapper.

alter function public.record_online_duel_result(uuid, uuid) set schema private;
alter function private.record_online_duel_result(uuid, uuid) rename to record_online_duel_result_unchecked;

revoke all on function private.record_online_duel_result_unchecked(uuid, uuid)
  from PUBLIC, anon, authenticated, service_role;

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
  v_state jsonb;
begin
  if p_match_id is null or p_user_id is null then
    raise exception using errcode = '22023', message = 'MATCH_AND_USER_REQUIRED';
  end if;

  select game_state into v_state
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_NOT_FOUND';
  end if;
  if coalesce(v_state->>'serverAuthority', '') <> 'supabase-v1' then
    raise exception using errcode = 'P0001', message = 'MATCH_NOT_SERVER_AUTHORITY';
  end if;

  return private.record_online_duel_result_unchecked(p_match_id, p_user_id);
end;
$$;

revoke all on function public.record_online_duel_result(uuid, uuid) from PUBLIC, anon, authenticated;
grant execute on function public.record_online_duel_result(uuid, uuid) to service_role;
