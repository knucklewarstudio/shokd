-- Keep admin writes separate from read policies to avoid overlapping permissive RLS policies.

drop policy if exists achievement_claims_admin_write on public.achievement_claims;
create policy achievement_claims_admin_insert on public.achievement_claims
for insert to authenticated with check (private.is_admin());
create policy achievement_claims_admin_update on public.achievement_claims
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy achievement_claims_admin_delete on public.achievement_claims
for delete to authenticated using (private.is_admin());

drop policy if exists card_info_admin_write on public.card_info;
create policy card_info_admin_insert on public.card_info
for insert to authenticated with check (private.is_admin());
create policy card_info_admin_update on public.card_info
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy card_info_admin_delete on public.card_info
for delete to authenticated using (private.is_admin());

drop policy if exists card_properties_admin_write on public.card_properties;
create policy card_properties_admin_insert on public.card_properties
for insert to authenticated with check (private.is_admin());
create policy card_properties_admin_update on public.card_properties
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy card_properties_admin_delete on public.card_properties
for delete to authenticated using (private.is_admin());

drop policy if exists card_sets_admin_write on public.card_sets;
create policy card_sets_admin_insert on public.card_sets
for insert to authenticated with check (private.is_admin());
create policy card_sets_admin_update on public.card_sets
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy card_sets_admin_delete on public.card_sets
for delete to authenticated using (private.is_admin());

drop policy if exists card_unlocks_admin_write on public.card_unlocks;
create policy card_unlocks_admin_insert on public.card_unlocks
for insert to authenticated with check (private.is_admin());
create policy card_unlocks_admin_update on public.card_unlocks
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy card_unlocks_admin_delete on public.card_unlocks
for delete to authenticated using (private.is_admin());

drop policy if exists discord_links_admin_write on public.discord_links;
create policy discord_links_admin_insert on public.discord_links
for insert to authenticated with check (private.is_admin());
create policy discord_links_admin_update on public.discord_links
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy discord_links_admin_delete on public.discord_links
for delete to authenticated using (private.is_admin());

drop policy if exists game_maps_admin_write on public.game_maps;
create policy game_maps_admin_insert on public.game_maps
for insert to authenticated with check (private.is_admin());
create policy game_maps_admin_update on public.game_maps
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy game_maps_admin_delete on public.game_maps
for delete to authenticated using (private.is_admin());

drop policy if exists match_results_admin_write on public.match_results;
create policy match_results_admin_insert on public.match_results
for insert to authenticated with check (private.is_admin());
create policy match_results_admin_update on public.match_results
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy match_results_admin_delete on public.match_results
for delete to authenticated using (private.is_admin());

drop policy if exists site_config_admin_write on public.site_config;
create policy site_config_admin_insert on public.site_config
for insert to authenticated with check (private.is_admin());
create policy site_config_admin_update on public.site_config
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy site_config_admin_delete on public.site_config
for delete to authenticated using (private.is_admin());

drop policy if exists tournaments_admin_write on public.tournaments;
create policy tournaments_admin_insert on public.tournaments
for insert to authenticated with check (private.is_admin());
create policy tournaments_admin_update on public.tournaments
for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy tournaments_admin_delete on public.tournaments
for delete to authenticated using (private.is_admin());

-- Lobby invite creation is shared by administrators and the sending player.
-- Combining these checks into one INSERT policy avoids overlapping policies.
drop policy if exists lobby_invites_admin_write on public.lobby_invites;
drop policy if exists lobby_invites_sender_create on public.lobby_invites;
create policy lobby_invites_insert on public.lobby_invites
for insert to authenticated
with check (
  private.is_admin()
  or (lower(from_email) = private.current_user_email() and status = 'pending')
);
create policy lobby_invites_admin_update on public.lobby_invites
for update to authenticated
using (private.is_admin()) with check (private.is_admin());
create policy lobby_invites_admin_delete on public.lobby_invites
for delete to authenticated using (private.is_admin());
