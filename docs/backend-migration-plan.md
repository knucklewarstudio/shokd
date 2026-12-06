# Backend Platform Migration Plan

## Objective

Remove the application's runtime dependency on the legacy hosted application platform while preserving Shokd's gameplay, player accounts, collections, administrative tools, Discord integration, and existing player data.

The migration is intentionally incremental. The current production application remains unchanged until each replacement is implemented, validated, and approved for release.

## Current-state inventory

The repository currently depends on the legacy platform in four layers:

1. **Frontend SDK and build integration**
   - `@base44/sdk` is initialized in `src/api/base44Client.js`.
   - `src/lib/app-params.js` reads platform app IDs, access tokens, and function-version settings.
   - `vite.config.js` installs the platform Vite plugin.
   - `package.json` includes both platform packages.

2. **Authentication and identity**
   - `src/lib/AuthContext.jsx` uses platform public app settings, current-user lookup, login redirects, and logout.
   - The app relies on platform user records and the `role` field for admin authorization.
   - Login, registration, password recovery/reset, MFA, and OAuth consent are user-facing flows that must be migrated together.

3. **Persistent data**
   - Entity definitions currently cover user profiles, decks, unlocks, achievements, matches, match results, presence, friendships, lobby invites, maps, card sets, card properties, site configuration, Discord links, and tournaments/entries.
   - These records contain player progression and economy data; migration must preserve identifiers and relationships wherever possible.
   - Existing entity access rules are part of the security model and must be translated into database row-level security and server-side authorization.

4. **Server-side operations and integrations**
   - Backend functions currently cover admin account operations, property attachment/translation, account deletion, preview deployment, Discord interactions/command sync, GitHub PR operations, integration status, leaderboard data, tournament results, and card catalogue sync.
   - Online matches and lobby state are persisted through Match records. Presence and invitations also use the database.
   - Browser code currently performs some economy and match mutations directly; sensitive operations must move behind trusted server-side validation.

## Recommended target architecture (proposal)

Use **Supabase** as the replacement backend:

- Supabase Auth for player identity, sessions, password recovery, MFA, and OAuth providers.
- Supabase Postgres for application entities, relational constraints, transactions, and row-level security.
- Supabase Edge Functions for trusted operations, Discord webhooks, admin actions, economy mutations, and tournament result processing.
- Supabase Realtime for lobby/presence/match event delivery, with server-authoritative writes for game state.
- Supabase Storage only where the app needs user-uploaded assets.
- GitHub Actions remains responsible for building and deploying the static frontend to GitHub Pages and can deploy database migrations/functions after required secrets are configured.

This is a recommendation, not an installed or connected service. No provider credentials or production data have been accessed as part of this repository audit.

## Migration phases

### Phase 0 — Inventory and safety baseline
- Record all entities, server functions, auth flows, realtime behavior, and external integrations.
- Identify sensitive operations that must be server-authoritative.
- Establish migration checks and a rollback plan.
- Do not remove the existing SDK or change production behavior.

### Phase 1 — Backend contracts and schema
- Define provider-independent app service contracts for auth, data access, realtime, and server operations.
- Translate every current entity into reviewed SQL migrations.
- Define row-level security for player-owned data and admin-only data.
- Add indexes, uniqueness constraints, and transaction boundaries for credits, unlocks, deck selection, lobby seating, and match completion.
- Add automated tests for authorization and economy invariants.

### Phase 2 — Replacement backend
- Implement the target provider adapter and Edge Functions.
- Move sensitive writes (credits, pack/crate opening, achievement claims, match result recording, tournament scoring, admin actions) into trusted server functions.
- Implement lobby and match realtime delivery without trusting client-supplied game outcomes.
- Rebuild Discord webhook/command operations against the new backend.

### Phase 3 — Data and identity migration
- Export existing entity data and produce a repeatable, idempotent import.
- Preserve player IDs or create an explicit old-ID-to-new-ID mapping.
- Reconcile record counts, relationships, card ownership, credit balances, tournament entries, and match history.
- Confirm the identity-provider migration path. Existing password hashes may not be exportable; if not, users will need a secure password-reset or account-claim flow.
- Never put service-role keys or migration credentials in frontend code or commit them to Git.

### Phase 4 — Cutover and retirement
- Run the replacement in staging and verify the full player/admin flows.
- Perform a final data sync and controlled cutover.
- Monitor errors and retain a documented rollback window.
- Only after successful cutover remove the old SDK, Vite plugin, app-parameter/token code, old function sources, and obsolete platform configuration.

## Release gates

A phase is not complete merely because the frontend builds. Before cutover, verify:

- Registration, login, logout, password recovery, MFA, and admin role enforcement.
- Player profile, decks, card unlocks, credits, achievements, and crate/pack opening.
- Lobby creation/join/leave, seat readiness, presence, spectators, and realtime match updates.
- Match history, leaderboard, tournament registration/scoring/results.
- Admin access to accounts, card sets, properties, maps, tournaments, Discord, pull requests, status, and theme settings.
- Discord signature verification and all supported commands.
- Data reconciliation and rollback readiness.

## Immediate next decision

Confirm the proposed Supabase target before Phase 1 generates provider-specific SQL, configuration, or deployment workflows. The repository can continue to be audited and contracts designed without credentials, but live backend provisioning and data import require the owner's Supabase project and secure access configuration.
