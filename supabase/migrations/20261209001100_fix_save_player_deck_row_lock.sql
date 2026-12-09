-- Fix save_player_deck for authenticated users without granting profile UPDATE.
-- SELECT ... FOR UPDATE requires UPDATE privilege on profiles. Use a
-- transaction-scoped advisory lock instead to serialize each player's
-- active-deck changes while keeping profile access read-only.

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
  player_id uuid := auth.uid();
begin
  if player_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if deck_name is null or length(btrim(deck_name)) < 1 or length(btrim(deck_name)) > 28 then
    raise exception 'Deck name must be between 1 and 28 characters' using errcode = '22023';
  end if;

  if jsonb_typeof(deck_cards) <> 'array' then
    raise exception 'Deck cards must be an array' using errcode = '22023';
  end if;

  -- Serialize active-deck changes per player without taking a row-level
  -- lock on profiles (which would require UPDATE privilege).
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(player_id::text, 0)
  );

  -- Keep the existing profile-readiness guard, but do not request a row lock.
  perform 1 from public.profiles where id = player_id;
  if not found then
    raise exception 'Player profile is not ready' using errcode = '23503';
  end if;

  update public.decks
    set is_active = false
    where owner_id = player_id and is_active;

  if deck_id is null then
    insert into public.decks (owner_id, owner_email, name, cards, is_active)
    select player_id, lower(u.email), btrim(deck_name), deck_cards, true
    from auth.users u where u.id = player_id
    returning * into saved;
  else
    update public.decks
      set name = btrim(deck_name), cards = deck_cards, is_active = true
      where id = deck_id and owner_id = player_id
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
