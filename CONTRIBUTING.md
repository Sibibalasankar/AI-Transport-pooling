# Contributing

## Local setup

Requirements: Node.js `>=22.18.0 <25`, pnpm `11.5.1`, and Docker Compose.

```sh
pnpm install
cp .env.example .env
docker compose up -d --wait
pnpm db:migrate
```

For a destructive reset of local PostgreSQL and Redis data only:

```sh
docker compose down --volumes
docker compose up -d --wait
pnpm db:migrate
```

`docker compose down --volumes` permanently deletes the local named database
volumes. It is not a production or shared-environment reset procedure. Seed
data will be added with the first domain feature milestone.

Run the API, web app and mobile app in separate terminals:

```sh
pnpm dev:api
pnpm dev:web
pnpm dev:mobile
```

The API binds to loopback by default. For physical-device testing, set
`API_HOST` and `EXPO_PUBLIC_API_BASE_URL` in the local `.env` to addresses
reachable from the device. The Next.js web server uses the server-only
`API_BASE_URL`; do not expose it as a `NEXT_PUBLIC_*` variable. Do not expose
the development database or Redis ports beyond the local machine.

The versioned API uses `/api/v1`; interactive OpenAPI documentation is
available at `http://127.0.0.1:3001/docs` and its JSON document at
`http://127.0.0.1:3001/docs/openapi.json` while the API is running.

## Identity development

The identity API supports E.164 phone numbers and passwords. Phone ownership
is not verified yet; the API explicitly returns `phoneVerified: false`.
Do not treat registration or an unverified profile as proof of identity.
Registration returns the same generic accepted response for new and existing
phone numbers to avoid exposing account existence; users then sign in
separately.
OTP delivery and private identity-document uploads are intentionally not
implemented until their provider, storage and retention requirements are
approved. Driver/provider verification is a manual admin review status only;
it does not itself verify a phone number or uploaded document.
For the pilot, document uploads are explicitly deferred; do not collect or
persist identity or vehicle documents.
The identity feature has a test-only OTP adapter for application tests; it is
not wired into API routes and cannot change `phoneVerified`. Do not reuse the
test code or adapter in local, staging or production app flows.
Admins and super-admins can suspend, deactivate and restore non-administrator
accounts through the audited account-status API. These statuses block sign-in
and revoke active sessions without deleting account data; deactivation is a
reversible access state, not a data-erasure operation.

### Local demo accounts

To create local sign-in accounts for the public roles, set a password of at
least 16 characters and the exact confirmation value in the ignored `.env`
file:

```dotenv
DEMO_SEED_PASSWORD=choose-a-local-password-at-least-16-characters
DEMO_SEED_CONFIRM=CREATE_LOCAL_DEMO_USERS
```

After migrations and local PostgreSQL/Redis are running, execute:

```sh
pnpm auth:seed-demo
```

This creates `farmer` (`+12125550101`), `driver` (`+12125550102`) and
`transport_provider` (`+12125550103`) accounts. These synthetic numbers are
for local testing only; all three accounts use the password configured in
`DEMO_SEED_PASSWORD`. The command accepts only development mode and a
loopback PostgreSQL host. It hashes passwords, records registration audit
events through the identity repository, and can be rerun without resetting
existing accounts. If a demo number already belongs to different credentials
or a different role, it stops without changing accounts.

The seed does not create administrator or support accounts. Use the separate
administrator bootstrap procedure below when local admin access is needed.
Never set demo seed values in staging or production.

Create the first local administrator once, after running database migrations:

```sh
pnpm --filter @farmer-pooling/api build
read -r -p "Initial admin E.164 phone: " ADMIN_INITIAL_PHONE
read -r -s -p "Initial admin password (16+ characters): " ADMIN_INITIAL_PASSWORD
printf '\n'
export ADMIN_INITIAL_PHONE ADMIN_INITIAL_PASSWORD
export ADMIN_BOOTSTRAP_CONFIRM=CREATE_INITIAL_ADMIN
pnpm auth:bootstrap-admin
unset ADMIN_INITIAL_PHONE ADMIN_INITIAL_PASSWORD ADMIN_BOOTSTRAP_CONFIRM
```

The bootstrap command refuses to run when any admin already exists and does
not print the phone or password. It creates a regular `admin`, never a
`super_admin`. Keep bootstrap credentials out of committed files and remove
them from deployment secrets after successful use.

The API persists one-way password hashes and hashes of random bearer tokens;
refresh tokens rotate on use. Authentication routes use Redis-backed
rate-limits and fail closed if Redis is unavailable. The example HMAC key is
for local development only. Generate a unique 32-byte key per deployment,
provide it through secret management, and never deploy the zero placeholder
from `.env.example`.

The web sign-in flow calls the same-origin Next.js session route. That
server-side boundary keeps API bearer tokens in HttpOnly, SameSite cookies,
refreshes expired access tokens and returns profile data without exposing
tokens to browser JavaScript. Keep the web API URL server-only.

The iOS/Android sign-in flow stores the API token pair with Expo SecureStore
and rotates the pair when restoring an expired access session. Do not replace
this with browser local storage or ordinary AsyncStorage. The Expo web export
is a build target only; secure mobile sign-in is deliberately unavailable in
web browsers. Phone ownership remains unverified, and device/session
management is available for listing and revoking the user's own sessions.

When deploying behind a reverse proxy, set `TRUSTED_PROXY_ADDRESSES` to the
proxy's exact IPs/CIDRs. Do not trust arbitrary forwarded headers or use a
blanket trust-all proxy setting; rate limits use the client IP resolved from
the configured trusted proxies.

## Architecture and quality

Read [the clean architecture skill](./.github/skills/clean-architecture/SKILL.md)
before making feature or architecture changes. The skill describes module
ownership, inward dependencies, security constraints and the completion gate.

Run the full local quality gate before opening a change:

```sh
pnpm check
```

Focused commands are available as `pnpm lint`, `pnpm typecheck`, `pnpm test`,
`pnpm build` and `pnpm format:check`. Do not report a check as passing unless
it was run and completed successfully.

## Dependency and secret policy

- Prefer maintained open-source dependencies and local development services.
- Avoid paid APIs and external AI services in core workflows.
- Pin direct dependencies and commit `pnpm-lock.yaml`.
- Never commit `.env`, credentials, production data or generated build output.
- Explain the need and operational cost before adding external providers.
