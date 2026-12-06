-- Server-authoritative admin account operations.
-- This RPC is callable only by the service role. The Edge Function must
-- authenticate the caller and verify profiles.role='admin' before invoking it.

create or replace function public.admin_adjust_credits(
  target_user_id uuid,
  credit_delta integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_profile public.profiles%rowtype;
begin
  if target_user_id is null then
    raise exception using errcode = '22023', message = 'A target account is required';
  end if;

  if credit_delta is null or credit_delta = 0 or abs(credit_delta::bigint) > 1000000 then
    raise exception using errcode = '22023',
      message = 'Credit adjustment must be a whole number between -1,000,000 and 1,000,000';
  end if;

  update public.profiles
  set credits = greatest(0, credits + credit_delta),
      updated_at = now()
  where id = target_user_id
  returning * into updated_profile;

  if not found then
    raise exception using errcode = 'P0002', message = 'Account profile not found';
  end if;

  return jsonb_build_object(
    'id', updated_profile.id,
    'email', updated_profile.email,
    'display_name', coalesce(updated_profile.display_name, ''),
    'credits', updated_profile.credits,
    'games', updated_profile.games,
    'wins', updated_profile.wins
  );
end;
$$;

revoke all on function public.admin_adjust_credits(uuid, integer) from public;
revoke all on function public.admin_adjust_credits(uuid, integer) from anon;
revoke all on function public.admin_adjust_credits(uuid, integer) from authenticated;
grant execute on function public.admin_adjust_credits(uuid, integer) to service_role;
