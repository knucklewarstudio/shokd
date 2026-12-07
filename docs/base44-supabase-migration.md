# Base44 export migration

This is a controlled export importer. It is **dry-run by default** and never contacts Base44.

## Export format

Export one JSON file per entity into a local directory that is not committed to Git:

AchievementClaim.json, CardInfo.json, CardProperty.json, CardSet.json, CardUnlock.json,
Tournament.json, Match.json, ChatMessage.json, Deck.json, DiscordLink.json,
Friendship.json, GameMap.json, LobbyInvite.json, MatchResult.json, PlayerPresence.json,
SiteConfig.json, TournamentEntry.json, PlayerProfile.json, and User.json.

Each file may be a raw array or an object with an array under data, items, or results.
Preserve each Base44 record's id, timestamps, and foreign-key identifiers. Do not export passwords or secrets.

## Dry-run

From the repository root:

    node scripts/import-base44-export.mjs --input ./private/base44-export

The default mode makes no network calls and performs no writes. It checks JSON/CSV structure,
legacy IDs, JSON-encoded fields, normalized email addresses, and references between
tournaments, matches, invites, chat messages, and tournament entries. It prints entity counts
and validation errors.

## Authentication prerequisite

Supabase profiles.id references auth.users.id. The importer matches profiles to already-existing
Supabase Auth users by normalized email. It does not create Auth users, migrate passwords,
or send invitations. Configure Auth providers, SMTP, redirect URLs, and account activation/reset
procedures before cutover.

## Explicit import

Only after reviewing a clean dry-run, backing up the database, confirming Auth users exist,
and obtaining explicit production-import approval, set SUPABASE_URL and
SUPABASE_SERVICE_ROLE_KEY in a local shell and run:

    node scripts/import-base44-export.mjs --input ./private/base44-export --apply

The service-role key is privileged. Keep it out of source control, browser bundles, screenshots,
and shared logs. Never add it to VITE_* variables.

The importer writes profiles first, then catalogue/configuration, tournaments, matches,
and dependent records. It uses legacy_id upserts and resolves old foreign keys to Supabase UUIDs.
This repository change does not perform an import or switch the live game runtime.
