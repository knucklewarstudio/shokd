# Base44 export migration

This is a controlled export importer. It is **dry-run by default** and never contacts Base44.

## Export format

Export one JSON or CSV file per game-data entity into a local directory that is not committed to Git. The importer accepts `<Entity>.json`, `<Entity>_export.csv`, or `<Entity>.csv`. JSON may be a raw array or an object with an array under `data`, `items`, or `results`. CSV headers must match Base44 entity field names.

Required entities are AchievementClaim, CardInfo, CardProperty, CardSet, CardUnlock, Match, ChatMessage, Deck, DiscordLink, Friendship, GameMap, LobbyInvite, MatchResult, PlayerPresence, SiteConfig, and PlayerProfile. Tournament and TournamentEntry are optional and are treated as empty when no export file is present.

Base44 built-in authentication is separate from game data. Do not export or create a `User` game-data entity. Preserve player emails in PlayerProfile and related rows so identities can be matched to Supabase Auth separately. Preserve each record's id, timestamps, and foreign-key identifiers. Do not export passwords or secrets.

Empty optional CSV values are omitted so database defaults apply. Deck card-count objects are converted to the Supabase deck array representation; match seat-color JSON is preserved as exported.

## Dry-run

From the repository root:

    node scripts/import-base44-export.mjs --input ./private/base44-export

The default mode makes no network calls and performs no writes. It checks JSON/CSV structure, legacy IDs, JSON-encoded fields, normalized email addresses, and references between tournaments, matches, invites, chat messages, and tournament entries. It prints entity counts and validation errors.

## Authentication prerequisite

Supabase profiles.id references auth.users.id. The importer matches profiles to already-existing Supabase Auth users by normalized email. It does not create Auth users, migrate passwords, or send invitations. Configure Auth providers, SMTP, redirect URLs, and account activation/reset procedures before cutover.

## Explicit import

Only after reviewing a clean dry-run, backing up the database, confirming Auth users exist, and obtaining explicit production-import approval, set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in a local shell and run:

    node scripts/import-base44-export.mjs --input ./private/base44-export --apply

The service-role key is privileged. Keep it out of source control, browser bundles, screenshots, and shared logs. Never add it to VITE_* variables.

The importer writes profiles first, then catalogue/configuration, tournaments, matches, and dependent records. It uses legacy_id upserts and resolves old foreign keys to Supabase UUIDs. This repository change does not perform an import or switch the live game runtime.
