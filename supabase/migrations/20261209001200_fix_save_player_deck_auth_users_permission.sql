-- Avoid reading auth.users from the authenticated invoker context.
-- The caller can read their own public.profiles row, which already contains
-- the email used by the deck record. Keep the function SECURITY INVOKER.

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

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(player_id::text, 0)
  );

  -- This read is permitted by the player's own-profile SELECT policy.
  perform 1 from public.profiles where id = player_id;
  if not found then
    raise exception 'Player profile is not ready' using errcode = '23503';
  end if;

  update public.decks
    set is_active = false
    where owner_id = player_id and is_active;

  if deck_id is null then
    insert into public.decks (owner_id, owner_email, name, cards, is_active)
    select player_id, lower(p.email), btrim(deck_name), deck_cards, true
    from public.profiles p
    where p.id = player_id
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
