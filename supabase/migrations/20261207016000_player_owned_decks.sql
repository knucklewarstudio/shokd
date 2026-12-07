-- Move deck ownership to immutable Supabase Auth UUIDs while retaining
-- owner_email temporarily for the legacy export/import reconciliation window.
alter table public.decks
  add column owner_id uuid references auth.users(id) on delete cascade;

-- Existing rows are associated only when a matching Supabase identity exists.
update public.decks d
set owner_id = u.id
from auth.users u
where d.owner_id is null
  and lower(d.owner_email) = lower(u.email);

create index decks_owner_id_created_idx
  on public.decks (owner_id, created_at desc)
  where owner_id is not null;

-- One active deck per account. The RPC below serializes selection by locking
-- the player's profile row before changing active flags.
create unique index decks_one_active_per_owner_idx
  on public.decks (owner_id)
  where is_active and owner_id is not null;

drop policy if exists "decks_owner_access" on public.decks;
create policy "decks_owner_access" on public.decks for all to authenticated
using (owner_id = auth.uid() or private.is_admin())
with check (owner_id = auth.uid() or private.is_admin());

create or replace function public.save_player_deck(
  deck_id uuid,
  deck_name text,
  deck_cards jsonb
)
returns public.decks
language plpgsql
set search_path = ''
as $$
declare
  saved public.decks;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if deck_name is null or length(btrim(deck_name)) < 1 or length(btrim(deck_name)) > 28 then
    raise exception 'Deck name must be between 1 and 28 characters' using errcode = '22023';
  end if;

  if jsonb_typeof(deck_cards) <> 'array' then
    raise exception 'Deck cards must be an array' using errcode = '22023';
  end if;

  -- Serialize active-deck changes for this player.
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then
    raise exception 'Player profile is not ready' using errcode = '23503';
  end if;

  update public.decks
    set is_active = false
    where owner_id = auth.uid() and is_active;

  if deck_id is null then
    insert into public.decks (owner_id, owner_email, name, cards, is_active)
    select auth.uid(), lower(u.email), btrim(deck_name), deck_cards, true
    from auth.users u where u.id = auth.uid()
    returning * into saved;
  else
    update public.decks
      set name = btrim(deck_name), cards = deck_cards, is_active = true
      where id = deck_id and owner_id = auth.uid()
      returning * into saved;
    if not found then
      raise exception 'Deck not found' using errcode = 'P0002';
    end if;
  end if;

  return saved;
end;
$$;

revoke all on function public.save_player_deck(uuid, text, jsonb) from public, anon;
grant execute on function public.save_player_deck(uuid, text, jsonb) to authenticated;
