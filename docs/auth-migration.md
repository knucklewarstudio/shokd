# Shokd authentication migration plan

## Selected account model

- Supabase Auth email + password is the primary credential.
- Google OAuth is an optional second sign-in method.
- Shokd usernames are public player identities and are separate from private email addresses.
- Existing player IDs and profile rows remain stable during the migration.
- Base44 remains the live authentication/runtime provider until a separately reviewed cutover.

## Username rules

The profile schema adds a nullable `username` field so existing accounts can be migrated without inventing names or blocking the migration. A player can claim a username after their Supabase account is provisioned.

- 3–20 characters.
- ASCII letters, numbers, and underscores.
- Uniqueness is case-insensitive (`Legend` and `legend` collide).
- The database enforces the format and uniqueness; client-side validation is only for user feedback.
- Usernames are not authentication credentials and must never be used to look up or disclose email addresses.
- The profile's existing self/admin row-level security remains in force.

New registrations should send `username` in Supabase Auth `options.data`. The Auth user trigger copies a supplied username into the profile. Existing accounts may keep `NULL` until they complete the username-claim step.

## Email/password flow

Use Supabase Auth `signUp({ email, password, options: { data: { username } } })`, `signInWithPassword`, `resetPasswordForEmail`, and `updateUser({ password })`. Keep email confirmation enabled in the hosted project. Never store passwords in Shokd tables or client metadata.

## Google OAuth

Google is optional and must be configured in the Supabase Dashboard before the button is enabled:

1. Create a Google OAuth client in Google Cloud Console.
2. Add the Supabase project's Auth callback URL to the Google OAuth client's authorized redirect URIs.
3. Enter the Google client ID and secret in Supabase Auth > Providers > Google.
4. Add the deployed Shokd origin and preview origins to Supabase Auth redirect URL allow-list.
5. Test both first-time Google signup and Google sign-in for an existing email account.

Supabase automatically links an OAuth identity to an existing user when the verified provider email matches that user's email. Keep email uniqueness and provider email verification enabled. Do not create a second Shokd profile for a Google identity that should belong to an existing account. Manual linking for a different email is a separate, optional capability and is currently documented by Supabase as beta; it should not be enabled as part of the initial rollout.

## Required configuration still owned by the project administrator

- Google OAuth client ID and secret in Supabase Dashboard (do not commit secrets).
- Auth Site URL and redirect allow-list for production and approved previews.
- SMTP provider and sender configuration for reliable confirmation and password-reset email.
- Email confirmation and password policy settings.
- First Supabase admin profile role, assigned through a trusted administrative process.

## Migration and rollout safety

- The existing Base44 app is still live; this PR does not change its login runtime.
- Do not import profiles until corresponding Supabase Auth users exist.
- Base44 passwords cannot be copied into Supabase Auth. Existing players will need a secure invite/password-reset or account-claim process.
- Preserve legacy account IDs and map profiles by verified email plus the migration's explicit legacy ID mapping.
- Test signup, confirmation, login, logout, password reset, Google sign-in, duplicate-email linking, session refresh, and account deletion in a preview before changing production routes.
- Do not perform production account provisioning, data import, or runtime cutover as part of this schema PR.
