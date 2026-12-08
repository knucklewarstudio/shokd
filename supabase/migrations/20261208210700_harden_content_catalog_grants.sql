-- Public visitors can read the shared game catalogue. Only authenticated
-- users can attempt writes, and the existing admin-only RLS policies decide
-- which authenticated users may perform them.
revoke references, trigger, truncate
  on public.card_sets, public.card_properties, public.card_info, public.game_maps, public.site_config
  from anon, authenticated;

grant select
  on public.card_sets, public.card_properties, public.card_info, public.game_maps, public.site_config
  to anon, authenticated;

grant insert, update, delete
  on public.card_sets, public.card_properties, public.card_info, public.game_maps, public.site_config
  to authenticated;
