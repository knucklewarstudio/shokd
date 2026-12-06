# Supabase backend foundation

This directory is the proposed Supabase backend for Shokd. The application is
**not switched to Supabase by these files**; the existing backend remains the
runtime source of truth until the migration, data reconciliation, and cutover
are separately approved and tested.

## Local validation

1. Install the Supabase CLI.
2. Run `supabase start` from the repository root.
3. Apply migrations with `supabase db reset`.
4. Run the schema smoke check with:
   `psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/schema_smoke.sql`.

The smoke check verifies that all expected application tables exist and have
row-level security enabled. It is a schema guard, not a substitute for the
planned authenticated-user RLS integration suite.

## Identity and migration

- Supabase Auth user UUIDs are the identity key in `profiles.id`.
- Email addresses remain compatibility attributes for existing game records.
- `legacy_id` columns preserve old backend record identifiers during import.
- The first admin role must be granted through a trusted server-side operation
  after the owner account is established. Never expose a service-role key in
  browser code.
- Existing password hashes are not assumed to be portable. Account migration
  must confirm the legacy provider's export capabilities; a secure account
  claim or password-reset flow may be required.

## JSON conversion

The legacy API stores several structured values as JSON strings. The schema
uses `jsonb` for card-set cards, deck cards, map spawns/nodes, match state,
seat colours, player decks, spectators, teammate emails, tournament placement
points, and processed match IDs. Import tooling must parse, validate, and report
invalid values rather than silently coercing them.

## Server-authoritative operations

Clients must not directly mutate credits, unlocks, match turns/state/results,
tournament scoring, or progression. Those operations will be implemented as
authenticated Edge Functions or database RPCs with transactional validation.
