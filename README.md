# Shokd

Shokd is a browser-based tactical trading card game developed in this repository.

## Source of truth

GitHub is the source of truth for Shokd's application code.

- Make changes in a feature branch.
- Open a pull request against `main`.
- Run the repository checks and review the changes before merging.
- Merges to `main` trigger the GitHub Actions build and GitHub Pages deployment.

Do not edit a separately hosted copy of the frontend. Changes should be made here and reviewed through pull requests.

## Requirements

- Node.js 22 or newer
- npm

## Local development

Clone the repository, install dependencies, and start the Vite development server:

```bash
npm install
npm run dev
```

Vite prints the local development URL in the terminal.

## Validation

Run the project checks before opening or updating a pull request:

```bash
npm run lint
npm run typecheck
npm run build
```

## Tournament result scoring function

The `record-tournament-result` Supabase Edge Function accepts a POST body containing `{ "matchId": "..." }` and requires a valid Supabase bearer token. The function verifies the token with Supabase Auth and passes the verified account email to the service-role-only `record_tournament_result` database RPC.

The RPC locks the match and all participating tournament entries, validates FFA/group-points eligibility and shared group assignment, then updates every entry and marks the match recorded in one database transaction. It uses each entry's `processed_matches` ledger to make retries safe and to recover from partial writes made by the legacy implementation. The RPC is not executable by anonymous or authenticated database roles.

This adds source code and migration files only. It does not deploy the Edge Function, provision a Supabase project, migrate data, or change the current application runtime.

## Deployment

The GitHub Actions workflow in `.github/workflows/pages.yml` builds the frontend and deploys it to GitHub Pages when changes are pushed to `main`.

The published preview is:

https://knucklewarstudio.github.io/shokd/

Pull requests run the build, lint, and type-check steps without deploying the site. A push to `main` runs the deployment workflow.

## Application services

The GitHub Pages workflow publishes the frontend. Features that require authentication, persistent data, or server-side operations also rely on the application's configured service endpoints and credentials. Those integrations must be configured for the target environment; a successful static-site build alone does not verify that those services are reachable.

## Project structure

- `src/` — application UI and game logic
- `src/components/admin/` — administrative panels
- `src/game/` — card, map, property, match, and tournament systems
- Server-function source — backend operations maintained alongside the application
- `.github/workflows/` — CI and GitHub Pages deployment workflows

## Contribution guidelines

- Use a descriptive feature branch for each change.
- Keep pull requests focused and explain the behavior being changed.
- Preserve existing card, map, tournament, and gameplay behavior unless the change explicitly targets it.
- Never commit API keys, access tokens, passwords, or other secrets.
