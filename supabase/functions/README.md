# Supabase Edge Functions

## `admin-accounts`

Provides the Admin Accounts panel's `list` and `adjustCredits` actions.

- Authenticates the caller with their Supabase access token.
- Checks the caller's `profiles.role` on the server; non-admin users receive `403`.
- Uses the service-role client only inside the Edge Function to list Auth users and their public profile fields.
- Performs credit changes through the `admin_adjust_credits` SQL function, which clamps balances at zero and is executable only by `service_role`.
- Returns an allowlisted subset of user/profile fields; it never returns Auth metadata, password data, or tokens.

## `leaderboard`

Reproduces the existing leaderboard contract from the legacy shared builder:

- Requires a valid signed-in Supabase user.
- Reads the top 300 profile rows ordered by wins, then calculates win-rate and best-streak boards.
- Requires at least five games for win-rate ranking.
- Returns the top 25 rows on each board, the caller's personal ranks, player count, and `minGames: 5`.
- Identifies the caller by Auth user ID and does not expose account email addresses.

## Deployment

After linking a Supabase project, deploy an individual function with:

```sh
supabase functions deploy admin-accounts
supabase functions deploy leaderboard
```

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions. Never place the service-role key in browser code or commit it to the repository.

The current frontend still authenticates through the legacy provider. These functions are not wired into the UI until the Supabase Auth migration is complete and the app is deliberately cut over.
