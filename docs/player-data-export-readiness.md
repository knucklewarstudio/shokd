# Player Data Export Readiness Audit

## Scope

This audit describes the supplied `shokd_exported_csv.zip` snapshot only. It does not query or modify the live legacy backend or the Supabase project. Personal email addresses, Discord identifiers, and player-specific values are intentionally omitted.

## Snapshot inventory

The archive contains 16 CSV files:

| Export | Rows | Status |
|---|---:|---|
| CardUnlock | 94 | Populated |
| CardSet | 1 | Populated |
| AchievementClaim | 5 | Populated |
| SiteConfig | 2 | Populated |
| PlayerProfile | 3 | Populated |
| PlayerPresence | 3 | Populated |
| MatchResult | 8 | Populated |
| Match | 1 | Populated |
| GameMap | 2 | Populated |
| Friendship | 1 | Populated |
| DiscordLink | 1 | Populated |
| Deck | 2 | Populated |
| ChatMessage | 0 | Empty file; no header row |
| CardProperty | 0 | Empty file; no header row |
| CardInfo | 0 | Empty file; no header row |
| LobbyInvite | 0 | Empty file; no header row |

The 12 populated exports contain 123 rows total. Every populated row inspected has `is_sample=false`.

## Migration blockers

1. **This is not a complete export of the current schema.** The archive contains no `Tournament` or `TournamentEntry` export, although the repository's Supabase schema includes `tournaments` and `tournament_entries`.
2. **Four zero-byte CSVs are ambiguous.** ChatMessage, CardProperty, CardInfo, and LobbyInvite have no headers. They may represent empty tables, failed exports, or unavailable export operations. Confirm their source record counts before treating them as empty.
3. **No authentication-user export is present.** PlayerProfile rows are not a substitute for an Auth user inventory or an identity mapping. A migration needs a verified mapping from each legacy account to its Supabase Auth UUID.
4. **The archive is only a snapshot.** It does not prove that records created or changed after export are included. A final delta export and reconciliation are required before cutover.
5. **JSON-shaped fields need validation.** Deck cards, card-set cards, map spawns/nodes, match decks/state, spectators, and other structured fields must be parsed and validated against the target schema. Invalid rows must be reported, not silently coerced.
6. **Sensitive state needs controlled import.** Credits, card unlocks, achievement claims, match results, tournament scoring, and admin roles must not be imported through browser-side writes. Use a trusted, repeatable server-side or local administrative import path.

## Recommended next steps

1. Re-export Tournament and TournamentEntry, and obtain explicit source counts for the four zero-byte exports.
2. Obtain a legacy account inventory and a secure, owner-controlled account-to-Supabase-UUID mapping. Do not export or commit passwords, access tokens, or service-role keys.
3. Produce a dry-run import manifest with per-entity source counts, parsed/invalid JSON counts, unresolved references, duplicate identifiers, and target counts.
4. Import into a non-production Supabase environment first, then reconcile profiles, credits, unlocks, achievements, decks, match history, maps, and tournament relationships.
5. Keep the production auth provider and production database unchanged until the dry run and end-to-end player/admin checks pass.

## Safety status

- No production database or authentication settings were changed.
- No player records were imported.
- No credentials or personal identifiers are included in this report.
- This audit is documentation only; it is not an import script and does not certify the archive as complete.
