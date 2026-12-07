# Supabase player data foundation

This change introduces the first UUID-owned player-data adapter without changing
the active runtime. Existing Profile and Deck screens continue to use the legacy
backend until the coordinated authentication/data cutover.

## Profiles

- `profiles.id` is the Supabase Auth UUID and profile creation is trigger-owned.
- The existing `supabaseProfile` adapter reads only the current user's profile.
- Player-editable fields are limited to display name, username, default mode,
  and default difficulty. Role, credits, and progression statistics are not
  client-writable.
- Username support depends on migration
  `20261207010000_profile_usernames.sql`, which is present in the repository
  but has not been applied to the hosted project.

## Decks

- Migration `20261207016000_player_owned_decks.sql` adds immutable
  `owner_id` UUID ownership and keeps `owner_email` temporarily for legacy
  export/import reconciliation.
- Existing rows are backfilled only when their email matches an existing
  Supabase Auth user. Unclaimed legacy rows remain unassigned until the
  account-claim/import process maps them to a verified identity.
- A partial unique index enforces one active deck per account.
- `save_player_deck` changes active selection and writes the deck in one
  transaction, serialized by locking the player's profile row.
- Deck card JSON is stored as a JSONB array of `[cardId, count]` pairs to match
  the existing database constraint. The adapter converts to/from the UI's
  object representation and tolerates legacy object-shaped values.
- Row-level security scopes player deck operations to `auth.uid()`; admins
  retain administrative access.

## Release boundary

The migration file is not applied to the hosted database by this PR. The new
adapter is not wired into the active UI because `AuthContext`, the profile
screen, and deck screen still use the legacy session. Do not deploy the
adapter until the username and deck migrations are applied and authenticated
integration tests pass. No player data is imported by this change.
