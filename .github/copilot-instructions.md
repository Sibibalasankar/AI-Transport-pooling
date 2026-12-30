# Repository-wide coding instructions

Before implementing or restructuring code, follow the
[`clean-architecture` skill](./skills/clean-architecture/SKILL.md). Organize
features by domain, keep dependencies pointing inward, and avoid duplicated
business rules across the API, web app and mobile app.

Do not add a dependency, paid service, abstraction or application layer unless
it is needed for an approved requirement. Validate input and authorization on
the server, never commit secrets, and run the smallest relevant quality
checks before reporting completion.
