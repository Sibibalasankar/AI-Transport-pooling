# Farmer Transport Pooling — Project Completion Plan

## Purpose

This plan turns the product requirements in
[farmer_transport_pooling_README.md](./farmer_transport_pooling_README.md)
into an implementation sequence with explicit dependencies and completion
checks. It prioritizes one safe, usable transport-pooling journey before
advanced automation or broad production operations.

## Repository baseline

The repository currently contains the product requirements document and a
minimal project README. No application source, package manifests, database
migrations, tests, or deployment configuration are present. Treat this as a
greenfield implementation; re-check the repository before each milestone and
adapt to any implementation that has since been added.

## Target MVP journey

```text
Driver/provider registers and is verified
  -> Publishes a journey, route, time window and spare vehicle capacity
Farmer registers and adds pickup, delivery and cargo details
  -> Submits a transport request
Platform finds candidates
  -> Checks route direction, detours, time windows, payload, volume
  -> Builds a feasible multi-stop pool and explains the result
Platform proposes a route and itemized price
  -> Each farmer and the driver/provider accepts or rejects
Platform confirms the booking and reserves capacity atomically
  -> Driver completes pickup and delivery stops
  -> Trip status and completion are recorded
Admin monitors verification, proposals, bookings and exceptions
```

An offer is not a booking. A booking is not a completed trip. Each transition
must be persisted and authorized; the UI must not display success until the
backend confirms it.

## Delivery principles

- Deliver backend rules and tests before relying on client-side checks.
- Keep hard feasibility constraints deterministic; use AI/optimization only
  to rank or improve solutions that already satisfy those constraints.
- Build one deployable application boundary at a time. Start with a modular
  API; introduce the separately deployable optimization service when its
  contract and workload are understood.
- Share versioned API contracts across web and mobile clients.
- Make capacity reservation, acceptance and trip-state changes transactional
  and safe to retry.
- Pilot in one agreed service area before expanding geography or feature scope.
- Do not require paid AI, map, messaging or payment APIs for core matching.

## Milestones

Complete milestones in order unless a dependency is explicitly removed. A
milestone is done only when its exit checks pass and its relevant
documentation is updated.

### 0. Confirm the MVP and operating assumptions

**Goal:** Resolve decisions that materially affect the data model, routing
rules and pilot.

- [ ] Select the first pilot service area, supported languages and initial
      farmer/provider cohort.
- [ ] Agree the first cargo categories, vehicle classes, units and any
      prohibited cargo combinations.
- [ ] Define pickup/delivery time-window semantics, maximum detour policy and
      what happens when no feasible match exists.
- [ ] Choose the initial route-data/routing approach and verify its usage,
      licensing, availability and operating-cost constraints.
- [ ] Define an initial pricing policy, who approves quotes, and whether MVP
      transactions are recorded as offline/cash or use a payment sandbox.
- [ ] Define pilot success measures, such as completed trips, successful pool
      rate, capacity utilization, cancellation rate and farmer-reported price
      transparency.
- [ ] Confirm local requirements for identity/document handling, commercial
      transport, privacy, insurance and payments before real-world operation.

**Exit checks**

- Product decisions above are documented with owners and unresolved risks.
- MVP scope explicitly excludes features that are not needed to complete the
  first trip.

The foundation uses pnpm, Node.js 24, TypeScript 5.9, Next.js, Expo, NestJS,
PostgreSQL/PostGIS and Redis. Pilot geography, cargo compatibility, pricing and
local compliance decisions remain open and must be resolved before domain
workflows are implemented.

### 1. Establish the development foundation

**Depends on:** The development-stack decisions from Milestone 0. Open
pilot/product decisions gate domain features, not the workspace foundation.

**Goal:** Create a reproducible workspace and a secure, testable API baseline.

- [x] Confirm the package manager, supported runtime versions and workspace
      boundaries before adding code.
- [x] Create the smallest useful monorepo structure for web, mobile, API,
      shared contracts and infrastructure.
- [x] Add local Docker Compose services for PostgreSQL/PostGIS and Redis;
      document startup and safe local reset commands. Add seed data with the
      first domain feature milestone.
- [x] Add validated environment configuration and a safe `.env.example`.
- [x] Establish formatting, linting, type-checking and focused test commands.
- [x] Create the NestJS API skeleton with health/readiness endpoints and
      versioned OpenAPI documentation.
- [x] Add database migration and test-database conventions.
- [x] Add CI checks for install, lint, type-check, tests and build.
- [x] Add initial web and Expo app shells only far enough to prove the shared
      API contract and local development workflow.

**Exit checks**

- A new developer can follow the docs to start the local dependencies and
  run all baseline checks.
- The frozen-lockfile install and CI quality commands pass locally; confirm
  the first hosted GitHub Actions run before merging.
- No production credentials, real user data or paid service requirement is
  introduced.

### 2. Implement identity and access controls (Complete—revised pilot scope)

**Depends on:** Milestone 1.

**Goal:** Establish who can perform each operation before adding sensitive
transport workflows.

- [x] Define user, role, profile and account-status models.
- [x] Implement phone/password authentication, opaque access/refresh token
      lifecycle, rotation/revocation and server-side role/object authorization.
- [x] Add web sign-in through a same-origin HttpOnly-cookie boundary and
      mobile sign-in with platform secure credential storage and refresh.
- [x] Add a test-only OTP adapter; its result is not persisted as
      `phoneVerified` or exposed as production phone ownership verification.
      Development and production OTP delivery still require an approved
      provider.
- [x] Add audited admin account suspension/deactivation controls for
      non-administrator accounts, with session revocation and reversible
      status transitions.
- [x] Let users inspect and revoke their own sessions on web and mobile,
      including revoking all sessions.
- [x] Add farmer, driver and provider profile creation and self-service update.
- [x] Defer document metadata/upload/access; collect no identity or vehicle
      documents until private storage and retention are approved.
- [x] Add an audited admin review status flow for driver/provider profiles.
- [x] Add audit events for registration, admin bootstrap and verification
      status changes.
- [x] Enforce own-profile access and admin-only verification review.

**Exit checks**

- Tests cover permitted and forbidden roles, cross-account access attempts,
  invalid/expired credentials and verification state transitions.
- Account-status changes are audited; session management is restricted to the
  authenticated user's own sessions. Blocking an account revokes its sessions.
- Phone ownership remains explicitly unverified, and document collection is
  disabled. These are scope exclusions, not completed verification features.

The identity, authentication, manual review and account/session management
foundation is complete for the revised pilot scope. Phone ownership proof and
document collection are excluded; manual driver/provider review status is not
proof of phone or document ownership. Administrative controls are API-backed;
the broader operational console is part of Milestone 7.

**Revised pilot scope:** Keep phone ownership unverified and defer identity
and vehicle document uploads. Do not collect or persist these files until a
private storage and retention policy is approved; admin review remains
status-only. This milestone does not claim phone or document verification.

### 3. Model cargo, transport requests and published journeys

**Depends on:** Milestone 2.

**Goal:** Persist the two inputs to pooling: farmer demand and driver/provider
capacity.

- [ ] Define and migrate farm locations, cargo, transport requests, vehicle
      capacity and journey/stop records.
- [ ] Store explicit units for weight, volume, distance and temperature;
      store timestamps consistently in UTC.
- [ ] Add create, read, update and cancel workflows with allowed-state rules,
      validation and history.
- [ ] Support pickup and delivery locations, time windows, cargo handling
      needs, budget preference and shared-transport preference.
- [ ] Support journeys with start/end locations, route/stops, planned
      departure/arrival windows, available payload/volume and maximum detour.
- [ ] Add geospatial indexes and location search for the selected pilot area.
- [ ] Add representative synthetic seed data and migration tests.

**Exit checks**

- Unverified drivers/providers cannot publish or confirm usable capacity;
  enforce the manual verification status on the server and test this before
  capacity is exposed.
- API and database tests cover invalid units/values, missing locations,
  request/journey expiry and update/cancel rules.
- A farmer can save a request and a verified driver/provider can publish
  capacity through documented APIs.
- Database constraints protect core relationships and prevent invalid
  negative capacity.

### 4. Build route-based candidate search and feasibility

**Depends on:** Milestone 3 and the routing decision in Milestone 0.

**Goal:** Find plausible journeys and reject infeasible ones for explainable,
deterministic reasons.

- [ ] Use PostGIS to find spatial candidates near the route corridor; do not
      equate geographic proximity alone with a valid match.
- [ ] Check route direction, pickup and delivery detours, required time
      windows, vehicle type, payload, cargo volume and cargo compatibility.
- [ ] Define behavior when route geometry or routing service data is missing,
      delayed or unavailable; never report an unverified route as feasible.
- [ ] Return structured eligibility reasons and rejection reasons.
- [ ] Add timeout/resource limits around route calculations and safe
      no-candidate responses.
- [ ] Create a rule-based baseline matcher with boundary and failure-case
      tests before introducing ranking or prediction.

**Exit checks**

- Tests demonstrate that nearby-but-wrong-direction, overloaded,
  over-volume, incompatible, late and over-detour candidates are rejected.
- Feasible candidates include a reproducible explanation and the routing
  inputs/version used.
- Search results do not expose another user's private contact or location
  data.

### 5. Create feasible pools and transparent quotes

**Depends on:** Milestone 4.

**Goal:** Combine compatible requests into a safe, explainable proposal.

- [ ] Define pool/proposal membership and proposal lifecycle, including
      expiry and recalculation when a member joins, leaves or changes cargo.
- [ ] Integrate bounded pickup-and-delivery optimization with capacity,
      precedence, time-window, detour and cargo constraints.
- [ ] Keep hard safety constraints outside any LLM or advisory model.
- [ ] Return an explicit no-solution result and safe alternatives; do not
      silently fall back to an infeasible route.
- [ ] Define deterministic cost inputs and a versioned allocation policy
      covering base cost, distance/time, detours, weight/volume and agreed
      expenses.
- [ ] Show each farmer an itemized quote and explain allocation inputs.
- [ ] Record the optimizer version, inputs, constraints, result and failure
      reason needed to reproduce a proposal.
- [ ] Add tests for multiple pickups/destinations, capacity boundaries,
      precedence, time conflicts, detour boundaries and recalculation.

**Exit checks**

- Every proposal passes the same hard constraints as candidate search.
- Cost shares sum to the quoted total under the chosen policy and use
  decimal-safe money arithmetic.
- A proposal cannot be accepted after expiry or after its inputs become
  stale; it must be recalculated.

### 6. Confirm bookings and manage the trip lifecycle

**Depends on:** Milestone 5.

**Goal:** Turn accepted proposals into capacity-safe bookings and track the
trip to completion.

- [ ] Implement farmer and driver/provider accept/reject actions with clear
      proposal versions and expiry.
- [ ] Reserve vehicle capacity and confirm all required parties in a single
      transaction or equivalent concurrency-safe workflow.
- [ ] Add idempotency for retry-prone acceptance, booking and payment-related
      operations.
- [ ] Define booking and trip state machines, cancellation/reschedule rules
      and auditable transition history.
- [ ] Assign driver/vehicle and create ordered pickup/delivery stops.
- [ ] Record pickup/loading and delivery completion; add proof-of-delivery
      mechanism appropriate to the pilot.
- [ ] Handle timeout, rejection, cancellation, reassignment, partial trip
      and service failure states explicitly.
- [ ] Persist important state-change events before notifying clients.

**Exit checks**

- Concurrency tests prove two requests cannot reserve the same final
  capacity.
- Duplicate retries do not duplicate bookings or state transitions.
- Only authorized actors can advance each state; clients cannot self-assert
  payment, pickup or delivery completion.
- An end-to-end API test completes one trip from accepted proposal through
  delivery.

### 7. Deliver the farmer, driver and admin workflows

**Depends on:** Milestones 2–6; client shells from Milestone 1.

**Goal:** Make the API journey usable on mobile and web without duplicating
business rules.

- [ ] Farmer flow: onboarding, farm/location selection, cargo/request entry,
      candidate/proposal review, transparent price decision and trip status.
- [ ] Driver/provider flow: profile/verification status, vehicle capacity,
      journey publishing, proposal decisions, stop workflow and trip history.
- [ ] Admin flow: verification review, user/vehicle status, request/journey
      oversight, pooling/booking monitoring and exception handling.
- [ ] Consume the versioned API through typed clients; keep authorization
      and feasibility decisions on the server.
- [ ] Provide clear loading, empty, offline/error, retry and success states.
- [ ] Add Tamil/English support for the MVP's critical flows and accessible,
      low-bandwidth forms.
- [ ] Prevent duplicate submissions and preserve safe drafts during network
      loss where practical.
- [ ] Add end-to-end tests for the most important farmer and driver journeys
      and responsive web checks.

**Exit checks**

- A farmer and a driver can complete the target MVP journey using the
  applications against the same backend.
- Critical screens communicate whether an action is pending, rejected,
  proposed, confirmed or completed.
- Accessibility and localization checks cover the core forms and actions.

### 8. Prepare and run a limited pilot

**Depends on:** Milestones 0–7.

**Goal:** Verify operational readiness and product value with a controlled
cohort.

- [ ] Add essential notifications for proposal, booking, trip and exception
      changes; notifications must reflect persisted state.
- [ ] Add structured logs, correlation IDs, health/readiness checks and
      actionable error reporting without leaking personal data.
- [ ] Document backup/restore, incident response, support escalation and
      release/rollback procedures.
- [ ] Run security, privacy, authorization, dependency and data-retention
      reviews relevant to the selected pilot.
- [ ] Verify map/routing data and provider terms, expected load, operating
      costs and offline failure behavior.
- [ ] Train pilot admins/providers and define a manual fallback for routing,
      matching or notification outages.
- [ ] Run a small pilot, measure agreed success metrics and collect farmer
      and driver feedback.
- [ ] Fix safety, data-integrity and workflow blockers before expanding.

**Exit checks**

- Restore and rollback procedures have been exercised, not merely written.
- Pilot operations can identify and resolve a failed booking or trip without
  editing production data manually.
- Expansion decisions are based on observed pilot metrics and documented
  user feedback.

## Later releases (not MVP blockers)

### Operational maturity

- [ ] Consent-based live GPS tracking, ETA, route deviation alerts and
      offline location sync.
- [ ] Payment provider sandbox followed by a separately approved live
      integration, verified webhooks, idempotency, refunds and reconciliation.
- [ ] Ratings, disputes, richer support tooling and operational reports.
- [ ] Expanded localization, connectivity resilience and service areas.

### Data-informed intelligence

- [ ] Collect appropriately consented, quality-checked historical data.
- [ ] Establish baseline metrics before training any predictive model.
- [ ] Evaluate ETA, demand and empty-capacity predictions offline and in
      advisory mode before production use.
- [ ] Add model versioning, drift/quality monitoring and safe rollback.
- [ ] Consider conversational or voice-assisted requests only after core
      flows and privacy controls are reliable.

## Cross-cutting completion checklist

Use this checklist for every milestone and feature:

- [ ] Server-side input validation, authentication and object/role
      authorization are implemented.
- [ ] Business rules live in the appropriate domain/service layer.
- [ ] Persistence changes use migrations and enforce needed constraints.
- [ ] Failure, timeout, retry, duplicate and unauthorized cases are handled.
- [ ] Unit/integration/end-to-end tests cover the behavior and important
      boundaries.
- [ ] API contracts, user-facing behavior and configuration documentation
      are updated.
- [ ] Lint, type-check, relevant tests and build have actually been run.
- [ ] Logs and audit events are useful without exposing secrets or
      unnecessary personal data.
- [ ] No unrelated files or unapproved paid dependencies are introduced.

## MVP release gate

Do not call MVP complete until all of these are demonstrated in a test or
controlled pilot:

1. A verified driver/provider publishes a journey with usable capacity.
2. A farmer submits a cargo request with pickup, delivery and time needs.
3. The platform finds a route-compatible candidate and rejects infeasible
   payload, volume, timing, cargo or detour cases.
4. Multiple farmers can be proposed as a pool, including different
   destinations when route constraints permit.
5. Farmer and driver/provider decisions are recorded against the same
   proposal version.
6. Capacity is reserved safely and the price share is understandable and
   reproducible.
7. An authorized driver can complete pickup and delivery with a persisted
   trip history.
8. Admins can verify participants and intervene in operational exceptions.
9. Web and mobile clients use the same backend rules and communicate errors
   and pending states accurately.
10. The pilot has an operational owner, support path, backup/restore
    procedure and measurable success criteria.

## Main risks and controls

| Risk                                          | Control                                                                                                          |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Treating nearby locations as a feasible route | Require route direction, complete pickup-to-delivery feasibility and bounded detours.                            |
| Overbooking or double acceptance              | Use transactional capacity reservation, idempotency and concurrency tests.                                       |
| Unsafe optimization output                    | Enforce deterministic hard constraints and return no-solution explicitly.                                        |
| Opaque or disputed pool prices                | Version the allocation policy and show an itemized, reproducible quote.                                          |
| Unreliable free map/routing services          | Verify terms and limits; design timeouts, fallback operations and realistic operating-cost assumptions.          |
| Sensitive identity/location data exposure     | Minimize retention, restrict access, use private document storage and audit sensitive actions.                   |
| Building too much before pilot evidence       | Defer ML, advanced chat, broad analytics and live payments until their prerequisites and value are demonstrated. |
| Incomplete operational readiness              | Require exercised restore/rollback and a named support process before pilot expansion.                           |
