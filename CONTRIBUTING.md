# Contributing

Start with the [current documentation](docs/README.md), [user/developer manual](docs/USER-MANUAL.md), [operation reference](docs/reference/OPERATIONS.md) and [release status](docs/releases/0.1.0-dev.57.md). Historical PRDs and milestone files provide context; current approved task scope and actual code govern changes.

Use Node 24.21 or later within Node 24 and npm. Clone the repository, restore pinned Windows search assets as documented in the README, and run `npm ci`. Start the console with `npm start`. Source PDF/OCR use needs the configured document runtime. Application behavioral changes should run meaningful affected checks, `npm test` and `npm run check`; update generated operation documentation with `npm run docs:operations` when operation contracts change. Website-only work uses the existing static [preview and Pages deployment](docs/SITE.md).

Reuse Wagalo, Wigolo and Crawlee Cloud before adding parallel implementations. Preserve upstream notices and record imports/adaptations in `third-party/imports.json`. Keep fixtures synthetic; never include credentials, private documents or local service configuration. Distinguish prepared, executed and verified behavior, and retain named failure/skip evidence. Changes should be small enough to review with their actual validation.

Report reproducible bugs through GitHub issues. For a suspected credential exposure or security-sensitive report, avoid posting secrets in a public issue; contact the repository owner privately using their GitHub profile contact details when available.

The application is AGPL-3.0-only. Imported material retains its original notices.