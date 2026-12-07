-- Move player progression and presence ownership from mutable email values
-- to immutable Supabase Auth UUIDs. Keep legacy email columns for import
-- reconciliation, but do not use them for post-cutover row authorization.

alter table public.card_unlocks
  add column owner_id uuid references auth.users(id) on delete cascade;

update public.card_unlocks as item
set owner_id = auth_user.id
from auth.users as auth_user
where item.owner_id is null
  and lower(item.user_email) = lower(auth_user.email);

create index card_unlocks_owner_id_created_idx
  on public.card_unlocks (owner_id, created_at desc)
  where owner_id is not null;

drop policy if exists "card_unlocks_owner_read" on public.card_unlocks;
create policy "card_unlocks_owner_read"
  on public.card_unlocks
  for select
  to authenticated
  using (owner_id = (select auth.uid()) or private.is_admin());

-- Reward issuance remains server/admin controlled. No player INSERT, UPDATE,
-- or DELETE policy is added.

alter table public.achievement_claims
  add column owner_id uuid references auth.users(id) on delete cascade;

update public.achievement_claims as claim
set owner_id = auth_user.id
from auth.users as auth_user
where claim.owner_id is null
  and lower(claim.user_email) = lower(auth_user.email);

create index achievement_claims_owner_id_created_idx
  on public.achievement_claims (owner_id, created_at desc)
  where owner_id is not null;

drop policy if exists "achievement_claims_owner_read" on public.achievement_claims;
create policy "achievement_claims_owner_read"
  on public.achievement_claims
  for select
  to authenticated
  using (owner_id = (select auth.uid()) or private.is_admin());

-- Achievement claims and rewards remain server/admin controlled. No player
-- INSERT, UPDATE, or DELETE policy is added.

alter table public.player_presence
  add column owner_id uuid references auth.users(id) on delete cascade;

update public.player_presence as presence
set owner_id = auth_user.id
from auth.users as auth_user
where presence.owner_id is null
  and lower(presence.user_email) = lower(auth_user.email);

create unique index player_presence_owner_id_unique
  on public.player_presence (owner_id)
  where owner_id is not null;

drop policy if exists "presence_owner_insert" on public.player_presence;
create policy "presence_owner_insert"
  on public.player_presence
  for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "presence_owner_update" on public.player_presence;
create policy "presence_owner_update"
  on public.player_presence
  for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "presence_owner_delete" on public.player_presence;
create policy "presence_owner_delete"
  on public.player_presence
  for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- Presence remains readable to authenticated players for online status.
-- Legacy rows without a matching Auth identity remain unowned and cannot be
-- modified by ordinary players until the verified account-claim importer
-- associates them with an owner UUID.
