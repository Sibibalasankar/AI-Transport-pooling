# Farmer Transport Pooling Platform

## Product Plan, Feature Backlog & Copilot Development Rules

> **Product vision:** Build a production-quality, route-based
> agricultural transport pooling platform for farmers, drivers and
> transport providers. Deliver both a mobile application and a web
> application. Keep the MVP development cost as close to zero as
> practical by using open-source tools and free development tiers.

------------------------------------------------------------------------

## 1. Product overview

The platform connects farmers who need to move agricultural goods with
vehicles that have available capacity and are already travelling
through, or can feasibly serve, the farmers' pickup and delivery areas.

Pooling is **route-based, not limited to farmers in the same village or
area**.

A farmer may join a vehicle when: - The farm or pickup point is close
enough to the vehicle's planned route, or a detour is economically and
operationally feasible. - The vehicle can deliver the cargo to the
farmer's requested destination. - The vehicle has sufficient remaining
payload and cargo volume. - Pickup and delivery time windows are
compatible. - The vehicle is suitable for the cargo and handling
requirements. - The farmer and driver/provider accept the proposed
booking and price.

Support two journey models: 1. **Existing journey capacity:** A driver
or transport provider publishes a planned journey and its unused
capacity. Compatible farmers can request to use that capacity. 2. **New
pooled journey:** Multiple transport requests are grouped and a suitable
vehicle is assigned to carry the combined loads.

Support both shared and different destinations, including multiple
pickup and drop-off stops, subject to route feasibility and vehicle
constraints.

### Product principles

-   Farmer-first, simple and accessible UX.
-   Tamil and English support; design for additional languages.
-   Mobile-first, low-bandwidth and resilient workflows.
-   Transparent, explainable pricing.
-   Safe, verified drivers and vehicles.
-   AI-assisted decisions with deterministic safety and feasibility
    rules.
-   No payment, route, capacity or identity claim should be shown as
    successful until confirmed by the relevant service/provider.

------------------------------------------------------------------------

## 2. Platforms and user roles

### Applications

-   **Mobile app:** React Native + Expo, for farmers and drivers.
-   **Web app:** Next.js + TypeScript, for farmers, drivers, transport
    providers and administrators.
-   **Backend API:** NestJS.
-   **AI and optimization service:** Python + FastAPI.

### Roles

-   Farmer
-   Driver
-   Transport provider / fleet operator
-   Support operator
-   Admin
-   Super admin

Enforce role-based access control on the server. Hiding a button in the
UI is not authorization.

------------------------------------------------------------------------

## 3. Recommended MVP technology stack

Use stable, actively maintained versions and pin dependencies.

  -----------------------------------------------------------------------
  Area                    Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Mobile                  React Native + Expo +   Android/iOS farmer and
                          TypeScript              driver apps

  Web                     Next.js + TypeScript    Responsive web portals
                                                  and admin

  Web UI                  Tailwind CSS +          Accessible reusable
                          shadcn/ui               components

  Backend                 NestJS + TypeScript     Business rules, APIs,
                                                  auth and workflows

  AI service              Python + FastAPI        Matching, optimization
                                                  and prediction
                                                  endpoints

  Route optimization      Google OR-Tools         Capacity-constrained
                                                  pickup and delivery
                                                  optimization

  ML                      Scikit-learn (when data Demand and ETA/cost
                          is sufficient)          prediction experiments

  Database                PostgreSQL + PostGIS    Transactional data and
                                                  geospatial queries

  Cache / jobs            Redis + BullMQ          Cache, asynchronous
                                                  tasks and retryable
                                                  jobs

  Maps                    OpenStreetMap data +    Map display
                          Leaflet / React-Leaflet 

  Routing                 Self-hosted OSRM or     Route distance,
                          another self-hosted     duration and geometry
                          router                  

  Realtime                Socket.IO               Trip and booking
                                                  updates

  Push                    Firebase Cloud          Mobile push
                          Messaging               notifications

  Object storage          MinIO in development;   Documents and cargo
                          compatible object       images
                          storage in production   

  API documentation       OpenAPI / Swagger       API contracts

  Testing                 Jest/Vitest, Supertest, Unit, integration and
                          Playwright, mobile test end-to-end tests
                          tooling, pytest         

  Dev environment         Docker Compose          Reproducible local
                                                  services

  CI                      GitHub Actions          Lint, typecheck, tests
                                                  and build

  Monitoring              Structured logs, health Operational visibility
                          checks;                 
                          OpenTelemetry/Sentry    
                          where affordable        
  -----------------------------------------------------------------------

### Cost rules

-   Core development tools and libraries should be free/open source.
-   Run PostgreSQL, PostGIS, Redis, MinIO and routing services locally
    with Docker during development.
-   Use OpenStreetMap responsibly. Public OSM tile and routing endpoints
    have usage policies and are not guaranteed production
    infrastructure. Do not treat public community servers as unlimited
    free APIs.
-   Self-hosting maps/routing removes per-request vendor charges but
    still requires compute, storage, bandwidth and maintenance.
-   FCM is suitable for push notification delivery, but SMS, WhatsApp,
    email delivery and OTP providers may incur charges.
-   Razorpay or another payment provider can be tested in sandbox mode.
    Real transactions incur provider and banking charges.
-   Free hosting tiers have limits, sleep/availability restrictions and
    may change. Do not promise zero operating cost for a reliable public
    production launch.
-   Do not make a paid LLM API mandatory. Core matching and optimization
    must work without an LLM. Add a local model or optional provider
    integration later.

------------------------------------------------------------------------

## 4. High-level architecture

``` text
React Native Mobile App              Next.js Web App
          |                                  |
          +--------------- HTTPS ------------+
                            |
                      NestJS API
      Auth | Users | Farms | Vehicles | Requests
      Journeys | Pooling | Booking | Pricing | Trips
      Payments | Notifications | Admin | Audit
                            |
              +-------------+-------------+
              |                           |
       PostgreSQL + PostGIS          Redis + BullMQ
              |                           |
              +-------------+-------------+
                            |
                 Python FastAPI service
        Candidate matching | OR-Tools optimization
        Pricing suggestions | Demand prediction
                            |
                Routing engine / map data
```

### Architecture rules

-   Start with a **modular monolith** in NestJS, not a large
    microservice fleet.
-   Keep the Python AI service independently deployable and communicate
    through versioned internal APIs.
-   Use one authoritative PostgreSQL database initially. NestJS owns
    transactional business data; the AI service accesses data through
    explicit APIs or carefully scoped read models, not ad-hoc duplicated
    writes.
-   Use asynchronous jobs for expensive matching, notifications,
    document processing and prediction.
-   Use WebSockets for live updates, but persist important events and
    state changes in the database.
-   Define API contracts and shared DTO/schema conventions before
    implementing clients.
-   Keep domain logic out of controllers, React components and database
    query files.

------------------------------------------------------------------------

## 5. Core end-to-end feature backlog

Use the checkboxes as the development tracker. A feature is complete
only when its backend, UI, validation, authorization, tests and relevant
documentation are complete.

### 5.1 Identity, authentication and access

-   [ ] Farmer registration and login
-   [ ] Driver registration and login
-   [ ] Transport provider / fleet registration
-   [ ] Admin and support login
-   [ ] Phone number and email verification
-   [ ] OTP provider abstraction (development mock; real provider
    configurable)
-   [ ] Secure password hashing where passwords are used
-   [ ] Access and refresh token lifecycle
-   [ ] Refresh token rotation and revocation
-   [ ] Role-based access control
-   [ ] Account profile and preferences
-   [ ] Session and device management
-   [ ] Account suspension, deactivation and deletion
-   [ ] Terms, privacy and location-consent records

### 5.2 Farmer and farm management

-   [ ] Farmer profile
-   [ ] One or more farm locations
-   [ ] GPS and manual location selection
-   [ ] Address, landmark and contact details
-   [ ] Saved pickup and delivery locations
-   [ ] Farmer identity / verification workflow
-   [ ] Preferred language
-   [ ] Booking and transport history
-   [ ] Farmer ratings and support history

### 5.3 Driver, provider and vehicle management

-   [ ] Driver profile and contact details
-   [ ] Driver identity and licence document submission
-   [ ] Transport provider / fleet profile
-   [ ] Vehicle registration and ownership details
-   [ ] Vehicle type and category
-   [ ] RC, insurance, fitness and pollution document records
-   [ ] Admin document review and verification status
-   [ ] Payload capacity in kg/tonnes
-   [ ] Cargo dimensions and usable volume
-   [ ] Vehicle availability and service area
-   [ ] Refrigeration and special equipment capability
-   [ ] Vehicle photos and condition notes
-   [ ] Document expiry reminders
-   [ ] Driver and vehicle ratings

### 5.4 Cargo and agricultural product

-   [ ] Product and crop categories
-   [ ] Product name and description
-   [ ] Weight and unit
-   [ ] Package, bag or crate count
-   [ ] Cargo dimensions and volume
-   [ ] Perishable, fragile and special-handling flags
-   [ ] Temperature requirements
-   [ ] Loading/unloading requirements
-   [ ] Cargo photos
-   [ ] Cargo compatibility rules

### 5.5 Transport requests

-   [ ] Create transport request
-   [ ] Pickup and delivery locations
-   [ ] Multiple pickup and delivery stops where supported
-   [ ] Pickup time window and delivery deadline
-   [ ] Cargo details and required vehicle type
-   [ ] Budget or pricing preference
-   [ ] Individual or shared transport preference
-   [ ] Edit and cancel request with state rules
-   [ ] Request expiry
-   [ ] Request status and history
-   [ ] Duplicate request prevention

### 5.6 Driver journey publishing

-   [ ] Publish an upcoming journey
-   [ ] Start and final destination
-   [ ] Planned departure and arrival windows
-   [ ] Planned route and intermediate stops
-   [ ] Available payload and cargo volume
-   [ ] Preferred pickup/delivery corridor
-   [ ] Maximum detour distance/time
-   [ ] Cargo restrictions
-   [ ] Update or cancel journey
-   [ ] Publish available capacity on an existing planned trip
-   [ ] Journey availability and expiry status

### 5.7 Route-based pooling and matching

-   [ ] Find journeys passing near a farmer's pickup location
-   [ ] Find compatible requests along a published journey
-   [ ] Geospatial candidate search using PostGIS
-   [ ] Route corridor and direction compatibility
-   [ ] Pickup detour calculation
-   [ ] Delivery detour calculation
-   [ ] Different destination support
-   [ ] Multiple pickup and drop-off support
-   [ ] Pickup and delivery time-window checks
-   [ ] Payload and volume checks
-   [ ] Cargo and vehicle compatibility checks
-   [ ] Maximum detour enforcement
-   [ ] Pooling group creation and membership
-   [ ] Add/remove member with capacity recalculation
-   [ ] Pool proposal expiry
-   [ ] Alternative journey suggestions
-   [ ] Match score and explanation
-   [ ] Farmer and driver acceptance workflow
-   [ ] Recalculate route and cost after any change

### 5.8 AI and optimization

-   [ ] Rule-based baseline matching before ML
-   [ ] Route-aware candidate ranking
-   [ ] OR-Tools capacity-constrained route optimization
-   [ ] Pickup and delivery precedence constraints
-   [ ] Time-window constraints
-   [ ] Maximum detour constraints
-   [ ] Vehicle payload and volume constraints
-   [ ] Cargo compatibility constraints
-   [ ] Explainable match reasons
-   [ ] Fair cost allocation suggestions
-   [ ] Demand forecasting after enough historical data exists
-   [ ] Empty-capacity prediction after enough data exists
-   [ ] ETA and cost prediction evaluation
-   [ ] AI model versioning and monitoring
-   [ ] Feedback collection and retraining pipeline
-   [ ] Optional Tamil/English conversational assistant
-   [ ] Optional voice-based request creation

**AI safety rule:** Optimization must be deterministic and enforce hard
constraints. An LLM must never override payload limits, vehicle
restrictions, pickup/delivery precedence, booking authorization or
payment state. ML predictions are advisory until validated.

### 5.9 Pricing and fair cost sharing

-   [ ] Base trip cost
-   [ ] Distance and time components
-   [ ] Weight and volume components
-   [ ] Pickup and delivery detour cost
-   [ ] Toll and other trip expenses
-   [ ] Special handling charges
-   [ ] Configurable allocation policy
-   [ ] Individual farmer cost breakdown
-   [ ] Marginal-cost-aware allocation
-   [ ] Price acceptance and versioned quote
-   [ ] Driver earnings calculation
-   [ ] Platform commission configuration
-   [ ] Refund and adjustment calculation
-   [ ] Pricing audit trail

### 5.10 Booking and trip lifecycle

-   [ ] Pool proposal display
-   [ ] Farmer acceptance/rejection
-   [ ] Driver/provider acceptance
-   [ ] All required confirmations
-   [ ] Booking reference
-   [ ] Booking timeout and expiry
-   [ ] Booking cancellation and rescheduling
-   [ ] Driver and vehicle assignment
-   [ ] Trip creation
-   [ ] Pickup stop workflow
-   [ ] Cargo loading confirmation
-   [ ] Delivery stop workflow
-   [ ] Delivery OTP / proof of delivery
-   [ ] Trip completion
-   [ ] Interrupted trip and exception handling
-   [ ] Trip history and status timeline

### 5.11 Tracking and maps

-   [ ] Map display and location search
-   [ ] Route geometry and stop display
-   [ ] Driver GPS updates during active trip
-   [ ] Farmer tracking view with consent
-   [ ] ETA display
-   [ ] Pickup and delivery arrival events
-   [ ] Route deviation detection
-   [ ] Geofence events
-   [ ] Offline location buffering and later sync
-   [ ] Location retention and access policy
-   [ ] Tracking frequency and battery controls

### 5.12 Payments and settlements

-   [ ] Payment quote and checkout
-   [ ] Payment gateway sandbox integration
-   [ ] UPI/card/net banking support through provider
-   [ ] Split amount calculation
-   [ ] Payment status and transaction records
-   [ ] Verified payment webhooks
-   [ ] Idempotent payment processing
-   [ ] Receipts and invoices
-   [ ] Refund workflow
-   [ ] Driver/provider settlement records
-   [ ] Payment reconciliation
-   [ ] Failed payment recovery
-   [ ] Cash payment recording where allowed

### 5.13 Communication and notifications

-   [ ] In-app notification centre
-   [ ] Push notifications
-   [ ] Booking and pooling notifications
-   [ ] Pickup/delivery reminders
-   [ ] Payment notifications
-   [ ] Trip status notifications
-   [ ] Route deviation alerts
-   [ ] Notification preferences
-   [ ] Farmer-driver chat
-   [ ] Message moderation and reporting
-   [ ] SMS/email/WhatsApp provider adapters (optional, may be paid)

### 5.14 Mobile applications

-   [ ] Farmer onboarding and dashboard
-   [ ] Farmer request creation and management
-   [ ] Route and capacity discovery
-   [ ] Pool proposal and price review
-   [ ] Booking and payment
-   [ ] Trip tracking
-   [ ] Driver onboarding and dashboard
-   [ ] Journey publishing and capacity updates
-   [ ] Driver booking management
-   [ ] Navigation and trip stop workflow
-   [ ] Cargo pickup and delivery confirmation
-   [ ] Driver earnings and history
-   [ ] Tamil/English localization
-   [ ] Accessibility and low-bandwidth support
-   [ ] Offline drafts and safe retry behaviour

### 5.15 Web application

-   [ ] Public landing and product information
-   [ ] Farmer portal
-   [ ] Driver portal
-   [ ] Transport provider portal
-   [ ] Admin portal
-   [ ] Role-specific dashboards
-   [ ] Request, journey and pooling management
-   [ ] Map-based route visualization
-   [ ] Booking and trip management
-   [ ] Payments and receipts
-   [ ] Notifications and chat
-   [ ] Responsive desktop/tablet/mobile layouts
-   [ ] Accessible forms and navigation

### 5.16 Admin, support and operations

-   [ ] User and role management
-   [ ] Farmer/driver/provider verification
-   [ ] Vehicle and document verification
-   [ ] Request and journey moderation
-   [ ] Pooling and trip monitoring
-   [ ] Booking cancellation support
-   [ ] Pricing and commission configuration
-   [ ] Payment/refund management
-   [ ] Dispute and complaint handling
-   [ ] Service-area and category management
-   [ ] Reviews moderation
-   [ ] Fraud investigation tools
-   [ ] Admin activity audit logs
-   [ ] Operational announcements

### 5.17 Analytics and reporting

-   [ ] Registered farmers, drivers and vehicles
-   [ ] Active requests and journeys
-   [ ] Pooling proposals and successful pools
-   [ ] Vehicle capacity utilization
-   [ ] Farmer cost and estimated savings
-   [ ] Driver earnings and platform revenue
-   [ ] Popular routes and corridors
-   [ ] Village and market demand
-   [ ] Average detour and delivery time
-   [ ] Cancellation and completion rates
-   [ ] Matching success and rejection rates
-   [ ] AI model quality metrics
-   [ ] CSV export and operational reports

### 5.18 Trust, safety, privacy and security

-   [ ] Verified identity and vehicle status
-   [ ] Secure document storage
-   [ ] Trip OTP and proof of delivery
-   [ ] Ratings and verified reviews
-   [ ] Cargo damage and loss reports
-   [ ] Dispute resolution
-   [ ] Emergency contact and incident reporting
-   [ ] Suspicious activity detection
-   [ ] Location sharing consent and access controls
-   [ ] Personal data retention and deletion
-   [ ] Encryption in transit and at rest where appropriate
-   [ ] Audit logs for sensitive actions
-   [ ] Backup and restore testing

### 5.19 Engineering, deployment and maintenance

-   [ ] Monorepo/workspace setup and package boundaries
-   [ ] Local Docker Compose environment
-   [ ] Environment variable validation
-   [ ] Database migrations and seed data
-   [ ] OpenAPI documentation
-   [ ] Unit and integration tests
-   [ ] Web and mobile end-to-end tests
-   [ ] AI and optimization tests
-   [ ] CI lint/typecheck/test/build pipeline
-   [ ] Staging and production configuration
-   [ ] Structured logging and correlation IDs
-   [ ] Health/readiness endpoints
-   [ ] Error and performance monitoring
-   [ ] Database backup and restore
-   [ ] Dependency and security scanning
-   [ ] Release and rollback procedure
-   [ ] Production runbook

------------------------------------------------------------------------

## 6. Suggested MVP release scope

Do not attempt to ship every feature in the backlog in the first
release. Build a complete, usable end-to-end journey first.

### MVP 1 --- Core transport pooling

-   [ ] Authentication and role management
-   [ ] Farmer and farm profile
-   [ ] Driver and vehicle registration
-   [ ] Admin verification
-   [ ] Cargo and transport request creation
-   [ ] Driver journey publishing with available capacity
-   [ ] Map and location selection
-   [ ] Route-based candidate search
-   [ ] Basic route-aware pooling rules
-   [ ] Payload and volume validation
-   [ ] Basic multi-stop route optimization
-   [ ] Transparent cost allocation
-   [ ] Farmer and driver booking confirmation
-   [ ] Booking and trip status
-   [ ] Basic admin dashboard
-   [ ] Basic notifications
-   [ ] Mobile farmer and driver flows
-   [ ] Web portals

### MVP 2 --- Operational maturity

-   [ ] Live GPS tracking
-   [ ] Payment sandbox, then provider integration
-   [ ] Delivery OTP and proof of delivery
-   [ ] Cancellation and refund workflows
-   [ ] Disputes and ratings
-   [ ] Better route and time-window optimization
-   [ ] Operational reports
-   [ ] Tamil localization and low-bandwidth improvements

### MVP 3 --- Advanced intelligence

-   [ ] Historical demand prediction
-   [ ] Empty-capacity prediction
-   [ ] ML-based match ranking
-   [ ] ETA and cost prediction
-   [ ] Conversational farmer assistant
-   [ ] Voice-based requests
-   [ ] Advanced fraud and anomaly detection

------------------------------------------------------------------------

## 7. Suggested repository structure

Use a monorepo to share contracts and reduce duplicated code. Keep
boundaries clear.

``` text
farmer-transport-pooling/
├── apps/
│   ├── web/                    # Next.js web application
│   ├── mobile/                 # React Native + Expo
│   ├── api/                    # NestJS modular monolith
│   └── ai-service/             # Python + FastAPI
├── packages/
│   ├── contracts/              # Shared API schemas/types
│   ├── config/                 # Shared lint/format/TS config
│   └── api-client/             # Typed client generated from API contract
├── infrastructure/
│   ├── docker/
│   ├── postgres/
│   ├── redis/
│   ├── routing/
│   └── scripts/
├── docs/
│   ├── architecture/
│   ├── decisions/
│   ├── api/
│   ├── database/
│   └── runbooks/
├── .github/
│   └── workflows/
├── .env.example
├── docker-compose.yml
├── README.md
└── CONTRIBUTING.md
```

Do not force this exact structure if the existing repository already has
a sound structure. Inspect first and preserve established conventions.

------------------------------------------------------------------------

## 8. Mandatory Copilot engineering instructions

Copilot must follow these rules for every task. These are project
requirements, not optional suggestions.

### 8.1 Work before coding

1.  Inspect the existing repository, package manifests, folder
    structure, architecture and coding conventions before changing
    anything.
2.  Read relevant modules and tests before implementing a feature.
3.  Identify the correct layer and existing reusable
    utilities/components.
4.  Write a short implementation plan listing files to create/update,
    API/data changes, risks and tests.
5.  Do not rewrite working modules or replace the architecture without
    an explicit reason and approval.
6.  If requirements are ambiguous or a decision affects security,
    payments, data integrity or architecture, ask before making an
    irreversible assumption.

### 8.2 Clean architecture and separation of concerns

-   Keep controllers/routes thin: parse, validate, authorize, call
    application services and map responses.
-   Put business rules in services/use cases or domain modules, not in
    UI components or controllers.
-   Keep persistence and database access in repositories/data-access
    modules.
-   Keep external providers behind interfaces/adapters.
-   Keep DTOs, validation schemas and API contracts explicit.
-   Keep AI orchestration separate from core business rules.
-   Do not allow the AI service to directly mutate critical booking,
    payment or identity state.
-   Use dependency injection where supported and avoid hidden global
    dependencies.
-   Avoid circular dependencies and cross-module access to internal
    implementation details.
-   Each module must have a clear responsibility and public interface.

### 8.3 Reuse and no redundant code

-   Search for existing components, hooks, services, validators,
    utilities and types before creating new ones.
-   Reuse shared code where it genuinely has the same responsibility.
-   Maintain a single source of truth for business rules, constants,
    enums and validation.
-   Do not copy-paste logic across mobile, web and backend.
-   Do not create generic abstractions for one-off code without a clear
    reuse case.
-   Remove dead code, unused imports, duplicate helpers and obsolete
    files introduced by the change.
-   Do not add dependencies for functionality already available in the
    project or standard library.
-   Avoid overengineering and unnecessary design patterns.

### 8.4 Code quality and maintainability

-   Use clear, descriptive names; avoid cryptic abbreviations.
-   Prefer small, focused functions and components.
-   Keep files ideally below 300--350 lines. If a file grows beyond
    this, split by responsibility; do not split mechanically into
    meaningless fragments.
-   Keep functions focused and limit nesting.
-   Use early returns where they improve readability.
-   Avoid `any`; use explicit types, generics, discriminated unions and
    safe unknown handling.
-   Do not suppress TypeScript or Python type errors to make a build
    pass.
-   Avoid magic numbers and strings; use named constants and
    configuration.
-   Handle loading, empty, success and error states in all user-facing
    flows.
-   Use consistent formatting, lint rules and naming conventions.
-   Add comments only when they explain intent, constraints or
    non-obvious decisions; do not narrate obvious code.

### 8.5 Security requirements

-   Validate all input on the server; client validation is only for UX.
-   Enforce authentication and authorization on every protected endpoint
    and resource.
-   Prevent insecure direct object references: verify that the caller
    can access each requested record.
-   Hash passwords with a modern password-hashing algorithm; never store
    plaintext passwords or OTPs.
-   Never commit secrets, API keys, credentials, private keys or real
    user data.
-   Use environment variables with schema validation and safe defaults.
-   Apply rate limits to login, OTP, search, booking and sensitive
    endpoints.
-   Use parameterized queries or safe ORM query APIs.
-   Validate uploaded file type, size and content; use private storage
    and signed access where appropriate.
-   Verify payment webhook signatures and make payment operations
    idempotent.
-   Do not trust client-supplied prices, roles, capacities, payment
    statuses or trip completion states.
-   Restrict location access to authorized users and active trip
    purposes.
-   Avoid leaking personal data, tokens, stack traces or internal
    details in API errors and logs.
-   Use secure CORS, cookie and security-header settings appropriate to
    the deployment.
-   Record audit events for sensitive administrative and financial
    actions.

### 8.6 Data and database quality

-   Use migrations for every schema change; do not rely on manual
    production database edits.
-   Define foreign keys, unique constraints, check constraints and
    indexes where appropriate.
-   Use PostGIS types and spatial indexes for location and
    route-corridor queries.
-   Store timestamps consistently in UTC and convert for display using
    the user's timezone.
-   Use decimal-safe numeric types for money; never use floating-point
    arithmetic for currency.
-   Store units explicitly for weight, distance, volume and temperature.
-   Use transactions for booking, capacity reservation, payment and
    settlement changes.
-   Protect against race conditions and overbooking using transactions,
    row locks or suitable concurrency controls.
-   Use soft deletion only where justified; define retention and
    deletion behaviour.
-   Add indexes based on real query patterns and verify query plans for
    expensive searches.
-   Never store derived values as authoritative unless their lifecycle
    and recalculation rules are defined.

### 8.7 API design

-   Use versioned, documented APIs.
-   Keep request and response schemas consistent.
-   Validate path, query and body parameters.
-   Use consistent error response structures and appropriate HTTP status
    codes.
-   Add pagination, filtering and sorting to collection endpoints.
-   Use idempotency keys for retry-prone booking and payment operations.
-   Avoid exposing database models directly as API responses.
-   Do not make breaking contract changes without updating clients and
    documentation.
-   Generate or maintain typed clients from the API contract where
    practical.

### 8.8 AI and route optimization quality

-   Keep hard constraints deterministic: payload, volume, time windows,
    route feasibility, cargo compatibility and pickup-before-delivery.
-   Never allow an LLM to approve an infeasible route or override
    vehicle safety constraints.
-   Start with a testable rule-based matching baseline; introduce ML
    only when sufficient quality data exists.
-   Make match scores and recommendations explainable.
-   Track optimization inputs, constraints, algorithm version, result
    and failure reason.
-   Handle no-solution results gracefully and provide safe alternatives.
-   Add tests for boundary conditions, overloads, time conflicts,
    detours and multiple drop-offs.
-   Use realistic synthetic datasets for development; do not invent
    production performance claims.
-   Apply timeouts and resource limits to optimization jobs.
-   Keep model inference out of synchronous request paths when it may be
    slow.

### 8.9 Frontend and mobile quality

-   Build reusable, accessible components with consistent design tokens.
-   Keep business logic out of presentational components.
-   Use typed API clients and explicit loading/error/empty states.
-   Prevent duplicate submissions and handle network retries safely.
-   Support low bandwidth and temporary connectivity loss where
    practical.
-   Request GPS, camera and notification permissions only when needed,
    and explain why.
-   Do not track location outside an authorized active workflow.
-   Make critical actions clear and provide confirmation for destructive
    operations.
-   Ensure keyboard, screen-reader and touch accessibility.
-   Test responsive web layouts and common mobile screen sizes.

### 8.10 Testing and completion criteria

For every feature: - Add unit tests for business rules and edge cases. -
Add integration tests for API, database and external adapter
behaviour. - Add end-to-end tests for important user journeys. - Test
authorization with both permitted and forbidden roles. - Test failure,
timeout, retry and duplicate-request scenarios. - Run formatter, linter,
type checker, tests and production build. - Update API docs, README and
relevant architecture notes. - Report exactly what changed, commands
run, test results and any known limitations.

**Definition of Done:** A feature is not complete merely because the UI
exists. Its API, authorization, validation, persistence, error handling,
tests, accessibility and documentation must be addressed.

### 8.11 Git and change discipline

-   Make small, reviewable changes.
-   Do not overwrite user changes or discard uncommitted work.
-   Do not run destructive commands without explicit approval.
-   Do not modify unrelated files.
-   Do not commit `.env`, secrets, build outputs, local databases or
    user data.
-   Keep commits focused and use meaningful messages.
-   Update `.env.example` when adding configuration; never include
    actual values.

------------------------------------------------------------------------

## 9. Copilot task execution workflow

For each development task, Copilot should follow this sequence:

1.  **Understand:** Restate the requested behaviour and acceptance
    criteria.
2.  **Inspect:** Read the existing implementation, related modules,
    contracts and tests.
3.  **Plan:** List the minimal files and layers that need changes.
4.  **Design:** Confirm data model, API contract, authorization and
    failure cases.
5.  **Implement:** Make the smallest complete change, reusing existing
    code.
6.  **Test:** Add/update tests and run lint, typecheck, tests and build.
7.  **Review:** Check duplication, security, performance, accessibility
    and regressions.
8.  **Document:** Update relevant docs and environment examples.
9.  **Summarize:** Report files changed, behaviour delivered, checks
    passed and remaining risks.

Copilot must not claim tests passed unless it actually ran them and
observed successful results.

------------------------------------------------------------------------

## 10. First implementation milestones

### Milestone 0 --- Repository foundation

-   [ ] Inspect repository and report current state
-   [ ] Confirm monorepo tooling and package manager
-   [ ] Establish lint, formatting and type-check rules
-   [ ] Set up Docker Compose for PostgreSQL/PostGIS and Redis
-   [ ] Set up NestJS API skeleton and health checks
-   [ ] Set up FastAPI service skeleton and health checks
-   [ ] Set up Next.js web app
-   [ ] Set up Expo mobile app
-   [ ] Establish shared contracts and environment validation
-   [ ] Add CI workflow

### Milestone 1 --- Identity and profiles

-   [ ] Authentication and role model
-   [ ] Farmer profile and farm locations
-   [ ] Driver profile
-   [ ] Vehicle registration and capacity
-   [ ] Admin verification workflow

### Milestone 2 --- Requests and journeys

-   [ ] Cargo model
-   [ ] Transport request workflow
-   [ ] Driver journey publishing
-   [ ] Map location selection
-   [ ] Geospatial candidate search

### Milestone 3 --- Pooling and pricing

-   [ ] Route-based matching baseline
-   [ ] Vehicle capacity validation
-   [ ] Pickup/drop-off feasibility
-   [ ] OR-Tools optimization
-   [ ] Cost allocation and quote
-   [ ] Farmer/driver acceptance

### Milestone 4 --- Trips and launch readiness

-   [ ] Trip lifecycle
-   [ ] Notifications
-   [ ] Basic tracking
-   [ ] Admin operations
-   [ ] Security and end-to-end testing
-   [ ] Staging deployment and pilot feedback

------------------------------------------------------------------------

## 11. First task to give GitHub Copilot

Do not ask Copilot to implement the entire platform in one prompt. Start
with repository inspection and foundation planning.

``` text
Read the complete project README and engineering instructions before making changes.

First inspect the existing repository, package manifests, folder structure,
framework versions, coding conventions, current implementation and tests.

Do not modify or delete files yet.

Return:
1. Current repository structure and technology inventory.
2. Existing working features and incomplete areas.
3. Architecture gaps and risks.
4. Recommended minimal monorepo structure for the agreed stack:
   - React Native + Expo mobile app
   - Next.js web app
   - NestJS modular monolith API
   - Python FastAPI AI/optimization service
   - PostgreSQL + PostGIS
   - Redis + BullMQ
   - Docker Compose
5. Proposed module boundaries and dependency direction.
6. Initial database entities and API boundaries.
7. Development milestones and exact first implementation tasks.
8. Risks relating to security, route optimization, data consistency and cost.

Follow the engineering rules in this README:
clean layered architecture, no redundant code, reuse existing components,
strict typing, secure defaults, small focused files, tests and documentation.

Do not introduce paid dependencies or paid API requirements.
Do not implement AI with an LLM when deterministic optimization is appropriate.
Do not start coding until the inspection and implementation plan are presented.
```

------------------------------------------------------------------------

## 12. Important product and engineering decisions

-   A vehicle match is not valid merely because a farm is geographically
    near a route. The complete pickup-to-delivery journey must be
    feasible.
-   A vehicle's unused capacity must account for both payload weight and
    cargo volume.
-   Different farmers may have different destinations.
-   Every proposed pool must be recalculated when a farmer joins, leaves
    or changes cargo.
-   Cost allocation must be transparent and reproducible.
-   Payments, bookings and capacity reservations must be
    concurrency-safe.
-   GPS tracking must be consent-based and limited to legitimate trip
    workflows.
-   Build the core pooling workflow before advanced predictive AI.
-   Pilot in a limited service area with real farmers and transport
    providers before expanding.
-   Confirm local transport, commercial vehicle, insurance, privacy and
    payment compliance requirements before public launch.

------------------------------------------------------------------------

## 13. Project success criteria

The MVP should demonstrate that: 1. A driver can publish a journey with
available capacity. 2. A farmer can create a cargo transport request
from a location along or near that route. 3. The system can identify a
feasible match. 4. The system can validate payload, volume, pickup,
delivery and detour constraints. 5. Multiple farmers can be pooled,
including farmers with different destinations. 6. A driver and the
relevant farmers can accept the proposal. 7. The system can calculate
and explain each farmer's cost share. 8. A confirmed trip can be managed
from pickup through delivery. 9. Admins can verify users/vehicles and
monitor the operation. 10. The mobile and web applications use the same
secure backend and business rules.

**Build the smallest complete, secure and testable version first. Add
complexity only when a real product requirement justifies it.**
