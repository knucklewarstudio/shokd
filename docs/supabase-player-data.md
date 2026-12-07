# Supabase player data foundation

This change introduces UUID-owned player data adapters and schema boundaries
without changing the active runtime. Existing Profile, Deck, collection,
achievement, and presence screens continue to use the legacy backend until the
coordinated authentication/data cutover.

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

## Progression and presence

- Migration `20261207017000_player_progression_uuid_ownership.sql` adds
  nullable `owner_id` UUID foreign keys to `card_unlocks`,
  `achievement_claims`, and `player_presence`.
- Existing rows are associated only when their legacy email matches a current
  Supabase Auth user's email. Unmatched rows remain unowned for the verified
  account-claim/import process.
- Player reads for card unlocks and achievement claims are scoped by
  `owner_id = auth.uid()`. Administrative reward-management policies remain.
- Players cannot directly insert, update, or delete card unlocks or achievement
  claims. Reward issuance remains server/admin controlled.
- Presence insert/update/delete policies require the caller's UUID to match
  `owner_id`; the unique owner index permits one presence row per account.
  Authenticated players retain presence reads for online status.
- Legacy email columns remain temporarily for import reconciliation and are
  not used as the new ownership authorization boundary.

## Release boundary

These migration files are not applied to the hosted database by this PR. The
new adapters are not wired into the active UI because the app still uses the
legacy session for player data. Do not deploy the adapters until the relevant
migrations are applied and authenticated integration tests pass. No player
data is imported by this change.
