-- Persist each player's explicitly selected favorite deck and card.
create table if not exists public.player_favorites (
  user_id uuid primary key references auth.users(id) on delete cascade,
  favorite_deck_id uuid references public.decks(id) on delete set null,
  favorite_card_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.player_favorites enable row level security;
grant select, insert, update, delete on public.player_favorites to authenticated;
grant select on public.player_favorites to service_role;

create policy "players_manage_own_favorites"
  on public.player_favorites for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "admins_read_player_favorites"
  on public.player_favorites for select to authenticated
  using (private.is_admin());

create trigger set_updated_at_player_favorites
  before update on public.player_favorites
  for each row execute function public.set_updated_at();

-- A favorite deck must belong to the player making the selection.
create or replace function public.validate_player_favorite_deck()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.favorite_deck_id is not null and not exists (
    select 1 from public.decks d
    where d.id = new.favorite_deck_id
      and (d.owner_id = new.user_id or private.is_admin())
  ) then
    raise exception 'Favorite deck must belong to the player' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_player_favorite_deck() from public, anon, authenticated;
create trigger validate_player_favorite_deck
  before insert or update of favorite_deck_id, user_id
  on public.player_favorites
  for each row execute function public.validate_player_favorite_deck();

create index player_favorites_deck_idx on public.player_favorites (favorite_deck_id)
  where favorite_deck_id is not null;
create index player_favorites_card_idx on public.player_favorites (favorite_card_id)
  where favorite_card_id is not null;
