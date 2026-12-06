# Shokd — Repository Guidance

## Source of truth

- GitHub is the source of truth for application code.
- Make changes on a feature branch and submit a pull request against `main`.
- Never modify `main` or the live hosted application directly.
- The GitHub Pages workflow deploys the frontend only; it does not deploy or provision backend services.

## Project conventions

- Preserve existing card, map, match, tournament, and progression behavior unless a change explicitly targets it.
- Keep secrets, access tokens, service-role keys, and production data out of source control and frontend bundles.
- Run `npm run lint`, `npm run typecheck`, and `npm run build` before proposing a change.
- Do not claim a backend integration is deployed or runtime-tested unless it has actually been verified.

## Backend migration

Shokd is being migrated away from its legacy hosted backend in stages. The current code still contains legacy SDK, auth, entity, and server-function dependencies. Do not remove those dependencies until replacement services are implemented and tested.

The migration plan is in `docs/backend-migration-plan.md`. Treat the current backend as transitional. New backend-facing code should be designed behind explicit service interfaces so the application can move incrementally without mixing provider-specific calls throughout gameplay components.

## Key frontend entry points

- `src/api/base44Client.js` — transitional legacy SDK client.
- `src/lib/AuthContext.jsx` — current authentication/session context.
- `src/game/` — gameplay services and game rules.
- `src/components/admin/` — administrative panels.
- `.github/workflows/` — CI and GitHub Pages frontend deployment.
