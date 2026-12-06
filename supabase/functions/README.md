# Supabase Edge Functions

## `admin-accounts`

Provides the existing Admin Accounts panel's `list` and `adjustCredits` actions.

- Authenticates the caller with their Supabase access token.
- Checks the caller's `profiles.role` on the server; non-admin users receive `403`.
- Uses the service-role client only inside the Edge Function to list Auth users and their public profile fields.
- Performs credit changes through the `admin_adjust_credits` SQL function, which clamps balances at zero and is executable only by `service_role`.
- Returns an allowlisted subset of user/profile fields; it never returns Auth metadata, password data, or tokens.

Deploy after linking a Supabase project with:

```sh
supabase functions deploy admin-accounts
```

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions. Never place the service-role key in browser code or commit it to the repository.

The current frontend still authenticates through the legacy provider. This function is not wired into the UI until the Supabase Auth migration is complete and the app is deliberately cut over.
