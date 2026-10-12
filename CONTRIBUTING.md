# Contributing

Use Node 24.21 or later within Node 24, and npm. Clone the repository, run `npm ci`, then `npm test` and `npm run check`.
Start the local development console with `npm start`.

Read docs/PRD.md and docs/IMPLEMENTATION-PLAN.md before implementing capabilities.
Reuse the three foundation projects first and record imports and modifications.
Submit behavioral tests for new logic and record actual execution evidence for worker changes.
Keep fixtures synthetic and deterministic. Never include credentials, private documents, or local service configuration.

The application is AGPL-3.0-only; imported material retains its original notices.
