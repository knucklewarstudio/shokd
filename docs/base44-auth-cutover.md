# Base44 authentication and backend cutover

## Goal

Move Shokd's identity, sessions, player data, and application operations to Supabase so the browser no longer depends on Base44 for authentication or game functionality.

The selected sign-in model is email/password with optional Google OAuth. A Shokd username is the public player identity; email remains private. Supabase Auth is the identity provider, Postgres/RLS is the player-data layer, and authenticated Edge Functions handle privileged operations.

## Current state (verified on main after PRs #32 and #33)

- `src/api/supabaseClient.js` initializes Supabase JS 2.120.0 with PKCE, persistent sessions, refresh, and URL callback detection.
- PR #34 adds a testable Supabase Auth service core for email/password, Google OAuth, session lookup, password recovery/update, and signup confirmation resend. It is not wired into the active UI yet.
- `src/lib/AuthContext.jsx` still imports `src/api/base44Client.js`, calls `db.app.getPublicSettings()`, checks `db.auth.me()`, and logs out/redirects through Base44.
- `src/pages/Login.jsx` delegates password login and Google login to `src/lib/authMfa.js`, which calls Base44 SDK methods.
- `src/pages/Register.jsx` calls Base44 register, OTP verification, and OTP resend methods.
- `src/pages/ForgotPassword.jsx` and `src/pages/ResetPassword.jsx` use Base44 password reset APIs and reset-token semantics.
- `src/lib/authMfa.js`, `src/lib/authMfaFlow.js`, `src/pages/Mfa.jsx`, and related MFA components implement Base44-specific MFA endpoints and token handling.
- `src/lib/app-params.js` reads and persists Base44 access tokens in browser storage.
- `src/game/profile.js` reads/writes Base44 `PlayerProfile` and `MatchResult` entities.
- `src/api/base44Client.js` constructs the Base44 SDK client.
- `src/App.jsx` waits for Base44 app public settings/auth state before rendering the app.


## Verified backend dependency inventory

### Player-facing entity calls

| Current Base44 entity | Supabase table already present | Current access pattern / migration note |
|---|---|---|
| `PlayerProfile` | `profiles` | Profile service reads/writes by email today; Supabase profile identity is the Auth UUID. Migrate profile lookups to `auth.uid()` and map legacy IDs. |
| `Deck` | `decks` | Owner access currently uses `owner_email`; migrate to immutable user UUID ownership. |
| `MatchResult` | `match_results` | Player history is read by email; current insert policy is admin-only, so result recording must go through a trusted Edge Function/RPC. |
| `Match` | `matches` | Online lobby/game code performs many client updates. Current RLS permits host creation and participant reads, but updates are admin-only. This is a hard blocker for online play until server-validated game commands or narrow RPCs exist. |
| `PlayerPresence` | `player_presence` | Authenticated reads and owner insert/update/delete currently use email. |
| `LobbyInvite` | `lobby_invites` | Party-scoped reads and sender inserts exist; transition rules need tests against invite accept/decline flows. |
| `Friendship` | `friendships` | Owner access currently keys off email; friend discovery and reciprocal operations need explicit policy tests. |
| `AchievementClaim` | `achievement_claims` | Frontend creates/updates claims, but current RLS grants only owner reads and admin writes. Needs a transactional claim/reward RPC or Edge Function. |
| `CardUnlock` | `card_unlocks` | Frontend creates unlocks, but current RLS grants only owner reads and admin writes. Reward issuance must be server-authoritative. |
| `DiscordLink` | `discord_links` | Owner read exists; link creation/verification should be performed through a server-side flow. |
| `ChatMessage` | `chat_messages` | Participant reads and match-author insert exist; depends on the match participant authorization helper. |

### Admin-managed entity calls

| Current Base44 entity | Supabase table already present | Current access pattern |
|---|---|---|
| `CardInfo` | `card_info` | Public read; admin-only insert/update/delete. |
| `CardProperty` | `card_properties` | Public read; admin-only insert/update/delete. |
| `CardSet` | `card_sets` | Public read; admin-only insert/update/delete. |
| `GameMap` | `game_maps` | Public read; admin-only insert/update/delete. |
| `SiteConfig` | `site_config` | Public read; admin-only insert/update/delete. |
| `Tournament` | `tournaments` | Public read; admin-only insert/update/delete. |
| `TournamentEntry` | `tournament_entries` | Self-registration while tournament is open; owner read/delete; admin update. |

### Existing Edge Functions and missing operations

Already deployed with JWT verification:
- `leaderboard`
- `admin-accounts`
- `record-tournament-result`
- `delete-account`

Still called from the Base44 frontend but with no matching Supabase Edge Function identified in the current project:
- `syncCardCatalog`
- `discordSyncCommands`
- `githubPulls`
- `integrationStatus`
- `deployPreview`
- `adminAccounts` is already covered by the deployed `admin-accounts` function, but the frontend invocation and request/response contract still need to be ported and verified.

The Discord admin UI also calls a hard-coded Base44-hosted endpoint for Discord interactions. That integration needs a deliberate replacement and secret-management design; do not move bot tokens or GitHub credentials into the browser.

### Authorization findings that affect sequencing

- All 18 application tables currently have RLS enabled, but this alone does not mean every existing frontend operation is authorized.
- Player-owned tables commonly use `user_email` / `owner_email` and `private.current_user_email()`. New code should transition ownership to Auth UUIDs rather than treating mutable email as a durable foreign key.
- `matches` currently has no participant update policy. Directly porting the existing client-side match mutations to Supabase will fail under RLS; broad participant update access would also expose trusted game state to tampering.
- `achievement_claims`, `card_unlocks`, and `match_results` currently restrict writes to admins. Reward granting and match-result recording must remain server-authoritative.
- `profiles` uses UUID ownership already, but the legacy profile/account claim process still has to provision Auth users and preserve the `legacy_id` mapping.
- Supabase tables are currently empty; no live player data or Auth accounts have been imported.

These findings mean the next backend milestone is not a generic CRUD wrapper. It is a set of narrowly scoped, tested game operations (match commands, rewards, result recording, profile/deck/friend/invite/presence access) with RLS or Edge Function authorization that preserves game integrity.

## Why auth cannot be switched in isolation

Supabase access tokens are not Base44 access tokens. Once a player signs in through Supabase, Base44 entity calls and Base44-specific functions will not automatically recognize that session. Replacing only the login and AuthContext would create a split-brain session: the UI would consider the player signed in while the existing data layer still rejects or ignores that identity.

Therefore, the production auth switch must happen only after all required player-facing Base44 data and operations have Supabase equivalents, and the frontend uses one consistent Supabase identity throughout.

## Target architecture

1. **Identity:** Supabase Auth email/password, optional Google OAuth, PKCE browser session, password recovery, and sign-out.
2. **Player identity:** `public.profiles.id` is the Supabase Auth UUID. `username` is the public handle (3–20 letters/numbers/underscores, case-insensitive unique). Email is never used as the public identity.
3. **Data access:** Supabase Postgres through the authenticated Supabase client with table-specific RLS policies. No service-role key in the browser.
4. **Privileged operations:** Supabase Edge Functions using verified bearer tokens and narrowly scoped server-side privileges.
5. **Realtime:** Supabase Realtime only for features whose data model and authorization rules have been migrated and tested.
6. **Legacy mapping:** Keep an explicit mapping from Base44 account/entity IDs to Supabase UUIDs during import. Do not assume a Base44 record ID can be reused as an Auth UUID.
7. **Base44 removal:** Remove the SDK, app-token storage, Base44 MFA routes/components, and Base44-specific runtime configuration only after no production code path imports or calls them.

## Implementation sequence

### Phase 1 — Backend dependency inventory and data contract

- Inventory every Base44 entity, function, integration, and auth dependency used by player-facing and admin routes.
- Map each operation to an existing Supabase table, RLS policy, RPC, or Edge Function.
- Identify any missing schema, policies, indexes, or Edge Functions before changing UI auth.
- Define the legacy-ID-to-Supabase-UUID mapping and account-claim procedure.
- Keep the existing Base44 runtime untouched during this phase.

### Phase 2 — Supabase authentication implementation (not enabled in production yet)

- Implement a Supabase-backed AuthContext using `getUser()`, `getSession()`, and `onAuthStateChange()`.
- Replace Base44 login/register/password-reset flows with Supabase email/password APIs.
- Add username collection and validation to registration; pass it as signup metadata for the existing profile trigger.
- Implement Google OAuth with a same-origin, allow-listed return path.
- Implement password recovery using Supabase recovery links and `updateUser({ password })`.
- Replace Base44 MFA with a deliberate Supabase MFA decision. Do not retain Base44 MFA calls after the cutover.
- Keep the new auth path behind a disabled-by-default rollout switch until Phase 3 is complete.

### Phase 3 — Supabase data and operations layer

- Migrate every player-facing Base44 entity read/write to the corresponding Supabase table or Edge Function.
- Migrate admin-only actions to server-side Edge Functions with role checks based on trusted app metadata/database roles, never user-editable metadata.
- Ensure every exposed table has RLS enabled and policies match ownership, public-read, and admin access requirements.
- Replace Base44 uploads, Discord operations, tournament operations, and other integrations with their approved Supabase/server-side equivalents where applicable.
- Add integration tests for each migrated operation.
- Remove Base44-specific dependencies from shared game services as each service is migrated.

### Phase 4 — Legacy account and data migration rehearsal

- Rehearse import against a non-production Supabase environment or isolated test project.
- Provision Supabase Auth identities using a secure account-claim flow; Base44 passwords are not transferable.
- Require players to set a new password through a verified email flow. Do not ask users to send passwords to support or place passwords in CSV files.
- Link imported player records using the explicit legacy mapping and verified account ownership.
- Test accounts with Google identity linking, existing email/password accounts, and unclaimed accounts.
- Validate row counts, foreign keys, ownership, and representative player journeys before any production import.

### Phase 5 — Controlled cutover and Base44 removal

- Confirm SMTP, email confirmation, password policy, Site URL, redirect allow-list, and Google OAuth provider configuration in Supabase.
- Enable Supabase auth and data access together, not as separate production switches.
- Run a staged smoke test: registration, email verification, login, refresh, logout, password reset, Google sign-in, profile, deck, collection, match history, friends, tournaments, and admin workflows.
- Monitor auth errors, Edge Function errors, and RLS denials.
- Keep a documented rollback window. Do not delete or disable Base44 data until the new runtime has passed its acceptance period.
- After cutover acceptance, remove Base44 SDK dependencies, Base44 environment variables, Base44 token storage, and obsolete auth/MFA components.

## Acceptance gates

- No player-facing route requires a Base44 access token.
- No player-facing code imports the Base44 SDK or calls Base44 auth, entities, functions, or integrations.
- Supabase Auth session survives reload and refreshes correctly.
- Every player-data operation is protected by verified identity and table-specific RLS or an authenticated Edge Function.
- Admin authorization is server-verified and cannot be self-assigned through user metadata.
- Existing player records are linked to the correct Auth UUID with an auditable legacy mapping.
- Account claim/password reset works without migrating Base44 passwords.
- Preview CI passes schema validation, RLS checks, lint/build, and integration tests.
- Production cutover is explicitly approved and separately verified.

## Explicit non-goals for this plan

- No production auth-provider settings are changed.
- No Google OAuth secrets or SMTP credentials are added to the repository.
- No production Auth users are provisioned.
- No production data is imported or deleted.
- No live frontend authentication or Base44 runtime is changed by this planning document.


## Supabase player profile service (implementation slice)

- `src/game/supabaseProfileCore.js` provides an injected, testable service that reads the signed-in player's `profiles` row by the Supabase Auth UUID and updates only player-editable settings.
- `src/game/supabaseProfile.js` binds that service to the shared Supabase browser client.
- The read model includes public username, display name, match totals, win/loss totals, streaks, and default game settings.
- The update allowlist is limited to `display_name`, `username`, `default_mode`, and `default_difficulty`. It rejects attempts to change role, credits, IDs, email, or match statistics.
- Profile creation remains owned by the `handle_new_user` Auth trigger. The client does not create missing profile rows.
- This service is not yet wired into `Profile.jsx` or the active Base44 AuthContext. That wiring waits for the coordinated auth/data cutover so Base44 identities are never mistaken for Supabase Auth UUIDs.
- Match statistics are read-only in this slice. The existing profile update policy must not be used to let a browser award itself wins, losses, streaks, or credits. A trusted, idempotent match-result operation is required before statistics writes are migrated.

### Required schema prerequisite

The repository contains `supabase/migrations/20261207010000_profile_usernames.sql`, but the live Supabase project's migration history currently lists only the first five migrations through `split_admin_rls_write_policies`. The username/column-grant migration is therefore not yet applied to the live project. The new profile service assumes that migration has been applied before it is enabled, because it selects `profiles.username` and relies on its column-level update grants. Do not apply it as part of this code-only PR or change the live database without a separately reviewed migration step.


## Trusted online duel result recording (implementation slice)

- `supabase/functions/record-online-duel-result/index.ts` verifies the caller's Supabase bearer token with Auth, then calls a service-role-only database operation using the verified Auth UUID. The request accepts only a match UUID; it does not accept a winner, player identity, or statistics payload.
- `public.record_online_duel_result(uuid, uuid)` locks the match row, requires a finished two-seat `duel`, confirms that the verified caller owns one of the participant profiles, and confirms that `winner_email` is one of the two seated emails.
- The database operation records every participant who has a matching Supabase profile, not just the caller. It uses a deterministic `match_results.legacy_id` ledger key and updates profile games, wins, losses, current streak, and best streak only when that player's result row is newly inserted. Concurrent retries serialize on the match row and cannot award duplicate statistics.
- Bot seats without a Supabase profile are not given player records or progression. The current match schema does not contain a reliable destroyed-unit statistic, so this operation records `units_destroyed = 0`; it does not invent that value.
- The first slice intentionally supports online `duel` matches only. Teams, assassins, free-for-all, local pass-and-play, and solo AI matches require separate result semantics and are rejected rather than scored incorrectly.
- `src/game/supabaseMatchResults.js` exposes a small client adapter that sends only the match UUID. It is not wired into the active Base44 game flow.
- The migration and Edge Function are committed to GitHub for review only. They have not been applied to the live Supabase database or deployed. The operation depends on the existing server-owned match policy: only trusted server/admin code can set a match to finished and write its winner. It must not be enabled until the Supabase match lifecycle is migrated to server-validated commands.


## Server-authoritative online duel lifecycle

The next migration slice adds a Supabase-owned online duel path for two human players in Classic or Control:

- create-online-duel creates a waiting lobby after verifying the caller and validating the submitted deck against the game catalogue, starter list, and that player's unlocked cards.
- join-online-duel atomically claims the open guest seat. set-online-duel-ready changes only the caller's own ready flag.
- start-online-duel checks both players, validates both decks and the selected map/scenario, then creates the opening game state on the server using the shared Shokd rules engine.
- play-online-duel-action accepts an allowlist of game commands, derives the acting seat from the verified Auth identity, applies the action with the same game engine used by the browser, and commits only if the stored sequence number still matches. Concurrent or stale actions are rejected.
- get-online-duel returns a player-specific state projection. The opponent's hand and draw-pile order are removed; only the draw-pile count remains visible.
- Direct anon/authenticated access to raw matches rows is revoked because the row contains both players' hidden cards. Reads and writes use authenticated Edge Functions instead.
- The browser adapter is isolated in src/game/supabaseOnlineDuel.js; it is not wired into the active Base44 lobby/game flow.
- This first server engine slice intentionally supports human 1v1 Classic and Control only. Teams, Assassins, FFA, bot seats, spectators, and tournament match creation are not enabled by these endpoints.

A serverAuthority marker is required for match actions and result recording, so imported or legacy client-written match rows cannot be used to award trusted Supabase stats. The original result ledger function is moved into the private schema behind a guarded public wrapper.

The migration and functions are source-code changes only. Do not apply the migration or deploy the functions to the production Supabase project until the PR has been reviewed and the frontend cutover is planned. The live game remains on Base44.


## Supabase online duel UI integration (staged)

- The frontend now has a Supabase-backed duel lobby screen for 1v1 Classic and Control: create, join by code, browse open duels, readiness, automatic host start, and resume by code.
- Active Supabase matches use the player-specific Edge Function projection and submit actions through the server-authoritative action endpoint. The board polls the match projection because raw match rows are intentionally not readable from the browser.
- This UI is selected only when a Supabase Auth session exists. Base44-authenticated players without a Supabase session still follow the existing Base44 lobby path. The Supabase Auth login/claim flow and live account/data migration remain prerequisites before existing players can use this path.
- No production migration or Edge Function deployment is performed by this UI change.


## Existing-player account claim (staged implementation)

- `/claim-account` requires the player to be signed in to their original Base44 account. It uses that authenticated account email (read-only in the form) to create a Supabase Auth identity with a newly chosen password. The confirmation session must match the same email. Base44 passwords cannot be migrated.
- Supabase email confirmation is requested with a same-app callback at `/claim-account/complete`. The callback is public so it works when the player opens the email on a different device; it only confirms the Supabase session and does not write player data. The browser never receives an admin/service-role key and does not write player progression.
- The importer matches imported `PlayerProfile` records only to Supabase Auth users with a confirmed email, using normalized email, then upserts the profile under that Auth UUID. Unverified identities stop the import rather than receiving player data. Other imported player records retain their normalized email ownership, which is what the existing email-based RLS policies check.
- The claim screen is deliberately an account-preparation flow, not a live login cutover. The existing Login page and AuthContext remain Base44-backed because most player data and game operations still depend on Base44. A claimed Supabase identity cannot yet be used to enter the production game.
- The Supabase Auth project currently has no migrated users and its email/SMTP settings are not configured. Email verification and account creation must be tested after SMTP and the application redirect URL are configured in the Supabase dashboard. No live account provisioning or data import is performed by this code change.
- Players should claim only with the exact email used by their old Shokd account. The migration importer attaches data only when that email matches; it does not transfer data based on username or a client-supplied legacy ID.

## Supabase account-flow implementation (staged; not a production cutover)

The feature branch now contains the first integrated Supabase account-flow implementation:

- VITE_AUTH_PROVIDER=supabase selects the Supabase Auth provider. When unset (the default), the existing Base44 authentication behavior remains unchanged.
- Supabase mode restores sessions with getSession(), validates the current identity with getUser(), follows onAuthStateChange(), and signs out through Supabase Auth.
- Registration uses email/password, a required public username, PKCE email confirmation, and a resend-confirmation action.
- Login uses Supabase email/password or Google OAuth.
- Google OAuth users without a Shokd username are sent through a username-completion step.
- Existing players can start a claim using the exact email from their old account, then verify that mailbox and choose a new password. The importer remains separate and still requires verified email matching.
- Password recovery sends a link through the Supabase callback and updates the password only after the recovery session is established.
- The callback strips auth tokens and provider error parameters from post-auth return destinations and constrains navigation to the app's origin/base path.

### Activation blockers — keep the flag unset

This implementation is intentionally staged. DO NOT set VITE_AUTH_PROVIDER=supabase in the production build yet. The protected application still contains Base44-backed player data and game operations. Switching identity before those operations are migrated would authenticate a player with Supabase while existing Base44 calls reject that identity.

Before enabling Supabase mode in any environment used for real players:

1. Complete and test the Supabase data/operations cutover for every protected player route and game action. A Supabase session by itself is not a substitute for Base44 entity access.
2. Apply the reviewed profile username migration to the target environment. The Google first-login username completion screen depends on profiles.username and its authenticated column-level update grant.
3. Configure Supabase Auth URL settings for the exact production callback path and any test/preview origins. The app uses /auth/callback, /reset-password, and /complete-profile under its deployment base path.
4. Configure Google as a Supabase Auth provider and register its OAuth redirect URI with Google. No provider secret is stored in this repository.
5. Send a real confirmation email and a real recovery email using the configured SMTP sender. A saved SMTP configuration is not proof of successful delivery.
6. Verify the email templates honor the per-request redirect destination ({{ .RedirectTo }} where the template constructs the confirmation/recovery URL).
7. Test signup, resend, confirmation, duplicate-email behavior, password login, Google first-login username completion, refresh/session restoration, logout, recovery, expired/used links, and legacy claim with separate test identities.
8. Run two-user ownership/RLS tests and the player journey integration suite before opening the flag to production.

The feature flag is a rollout guard, not evidence that the full data migration is complete. This branch does not change Supabase project settings, apply database migrations, provision Auth users, import player data, deploy Edge Functions, merge to main, or alter the live Base44 runtime.

9. Decide the Supabase MFA policy and implement it before cutover if Shokd users rely on Base44 MFA. Existing Base44 MFA factors cannot be transferred as Supabase factors; affected users will need a secure re-enrollment flow. The staged Supabase mode does not yet implement MFA enrollment or MFA-required sign-in challenges, and its legacy /mfa route is intentionally not used.
