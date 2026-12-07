-- Keep SECURITY DEFINER helpers outside the exposed Data API schema.
-- RLS policies call these helpers as authenticated users; anonymous callers
-- cannot enter the private schema or execute its functions.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

alter function public.current_user_email() set schema private;
alter function public.is_admin() set schema private;
alter function public.can_access_match(uuid) set schema private;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  )
$$;

create or replace function private.can_access_match(target_match_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.matches m
    where m.id = target_match_id and (
      private.is_admin()
      or lower(coalesce(m.host_email,'')) = private.current_user_email()
      or lower(coalesce(m.guest_email,'')) = private.current_user_email()
      or lower(coalesce(m.ally_email,'')) = private.current_user_email()
      or lower(coalesce(m.foe_email,'')) = private.current_user_email()
      or lower(coalesce(m.p5_email,'')) = private.current_user_email()
      or lower(coalesce(m.p6_email,'')) = private.current_user_email()
      or coalesce(m.spectators, '[]'::jsonb) ? private.current_user_email()
    )
  )
$$;

-- A trigger invokes this function internally; clients must not call it directly.
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Private helpers are available to signed-in requests for RLS evaluation,
-- but the private schema is not exposed through the Supabase Data API.
revoke all on function private.current_user_email() from public, anon, authenticated;
revoke all on function private.is_admin() from public, anon, authenticated;
revoke all on function private.can_access_match(uuid) from public, anon, authenticated;
grant execute on function private.current_user_email() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.can_access_match(uuid) to authenticated;

-- Avoid evaluating auth.uid() once per profile row.
drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin on public.profiles for select to authenticated
using ((select auth.uid()) = id or private.is_admin());

drop policy if exists profiles_update_self_or_admin on public.profiles;
create policy profiles_update_self_or_admin on public.profiles for update to authenticated
using ((select auth.uid()) = id or private.is_admin())
with check ((select auth.uid()) = id or private.is_admin());
