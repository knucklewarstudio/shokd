-- The browser needs SELECT permission before profile RLS policies can be evaluated.
-- RLS remains enabled and profiles_select_self_or_admin continues to scope visible rows.
grant select on table public.profiles to authenticated;
