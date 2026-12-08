-- Browser profile reads require table SELECT before RLS policies can be evaluated.
-- RLS remains enabled and profiles_select_self_or_admin continues to scope browser-visible rows.
grant select on table public.profiles to authenticated;

-- The admin-accounts Edge Function uses service_role for its privileged profile lookup.
grant select on table public.profiles to service_role;
