---
name: clean-architecture
description: Apply the project's feature-based clean architecture, security and quality standards when creating or changing API, web, mobile or infrastructure code.
---

# Clean Architecture Skill

Use this skill before implementing a feature, adding a package, changing
cross-app contracts or reorganizing project structure in this repository.

## Required workflow

1. Read the relevant feature, its tests, contracts and package conventions.
   Search for existing behavior before adding another implementation.
2. State the feature's boundaries, dependencies, security considerations and
   acceptance checks.
3. Keep the change limited to the necessary feature and its direct
   dependencies. Ask before making an irreversible product, security,
   payment or data-retention decision.
4. Implement at the correct layer, add focused tests, run the relevant
   formatter/linter/type-check/tests/build, and report exact outcomes.

## Architecture

- Organize implementation by **feature/domain**, not by global technical
  folders that mix unrelated feature behavior.
- Keep domain rules independent of frameworks, transport protocols and
  persistence. Keep application/use-case code responsible for orchestration.
- Treat controllers, route handlers, screens and UI components as adapters:
  validate/translate input, invoke the feature boundary and present results;
  do not place business rules in them.
- Put persistence, routing, notifications and other external integrations
  behind feature-owned ports and adapters. Wire dependencies at the
  application/module composition boundary.
- Dependencies point inward: adapters may depend on application/domain
  contracts; domain code must not import UI, NestJS, database clients or
  provider SDKs.
- Keep module APIs explicit. Do not reach into another feature's internals or
  create circular dependencies.
- Keep NestJS as a modular monolith. Do not split services or create an empty
  abstraction for hypothetical future reuse.

## Feature-based structure

Adapt to the repository's existing conventions, but keep ownership clear:

```text
apps/
  api/src/
    features/<feature>/
      domain/
      application/
      adapters/http/
      adapters/persistence/
      <feature>.module.ts
    app.module.ts
  web/
    app/                         # Next.js routes and layout composition
    src/features/<feature>/
      api/
      components/
      hooks/
      schemas/
      types/
    src/shared/                  # Truly cross-feature UI and utilities only
  mobile/
    app/                         # Expo Router routes and layout composition
    src/features/<feature>/
      api/
      components/
      hooks/
      schemas/
      types/
    src/shared/
packages/
  contracts/                     # Versioned cross-app API schemas/types
  api-client/                    # Add only when generated/typed client reuse exists
```

- A feature owns its UI, API calls, schemas and local types. Move code to
  `shared` only when it has a real shared responsibility and more than one
  consumer.
- Keep web and mobile presentation/platform behavior separate. Reuse API
  contracts and generated clients, not platform-specific components or
  duplicated server-side business rules.
- API DTOs/contracts are not database models. Map between transport,
  application and persistence representations at their boundaries.
- Keep route files thin and compose feature screens through explicit exports.

## Security and reliability

- Treat all client input and client state as untrusted. Validate and authorize
  every protected operation on the server, including record-level access.
- Never trust client-supplied roles, prices, capacity, payment or trip status.
- Keep secrets out of source, logs, test snapshots and error responses. Use
  validated environment configuration and safe local-only examples.
- Use parameterized database operations, migrations, constraints and
  transactions for data integrity and capacity reservation.
- Use decimal-safe money types and explicit physical units. Store timestamps
  consistently in UTC.
- Make retried state-changing operations idempotent where duplicate effects
  would be harmful.
- Restrict personal documents and live location to authorized, purpose-bound
  access with an explicit retention policy.
- Keep external providers behind adapters. Add timeouts and explicit failure
  states; never report success from a mock, timeout or unavailable service.
- Deterministic validation owns safety constraints. Optimization or AI may
  advise/rank only; it cannot override authorization, vehicle limits or
  route feasibility.

## Quality and resource discipline

- Prefer the smallest maintained dependency set that fits the approved stack.
  Check existing packages and platform APIs before adding dependencies.
- Prefer open-source/local development services. Do not require paid APIs or
  an LLM for core behavior; document unavoidable operational costs and
  provider limits.
- Avoid duplicate validators, constants, API calls and business rules. Define
  shared contracts once when multiple apps genuinely consume them.
- Avoid speculative frameworks, wrappers, generic abstractions, sample
  applications and dead code.
- Use strict typing; do not hide errors with `any`, unsafe casts, ignored
  compiler errors or success-shaped fallbacks.
- Handle loading, empty, error, retry and success states in user-facing
  workflows. Preserve accessibility and localization.
- Add focused tests for behavior, authorization, boundaries and failure
  cases. Do not add tests that merely restate implementation details.
- Update only directly related documentation and environment examples. Never
  overwrite unrelated or uncommitted user work.

## Completion gate

Before declaring a change complete, confirm:

- The feature's layer boundaries and dependency direction are intact.
- No duplicate implementation or unnecessary dependency was introduced.
- Server-side validation, authorization and failure behavior are covered.
- Relevant tests, lint, type-check and build were run and their results are
  reported accurately.
- Documentation/configuration examples match the implemented behavior.
