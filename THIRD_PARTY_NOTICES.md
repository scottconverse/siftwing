# Third-party source notices

Siftwing reuses selected source from three projects. Exact source paths, commits,
source hashes, destinations, and modifications are in `third-party/imports.json`.

## Wagalo

Copyright (C) 2026 Wagalo contributors. Selected retained-evidence, cursor, paging,
storage and MCP lifecycle code/patterns are used under AGPL-3.0-or-later.
The upstream license and NOTICE are preserved in `third-party/licenses`.
Wagalo was an independent implementation; Siftwing does not describe it as a Wigolo fork.
Only selected reusable source is published, with a fresh Siftwing history.

## Wigolo

Selected reciprocal-rank-fusion implementation from KnockOutEZ/wigolo,
AGPL-3.0-only. The upstream license is preserved in `third-party/licenses`.
Its algorithm is exercised through Siftwing's discovery adapter.

## Crawlee Cloud

Copyright (c) 2025 Crawlee Cloud. Selected Actor/run/schedule/webhook schemas and
webhook-template implementation are used under the MIT license.
The complete upstream MIT notice is preserved in `third-party/licenses`.

## Dependencies and fixture

The official Apify SDK and MCP SDK are dependencies, with their original package
licenses retained in their distributions. The Actor fixture uses the official SDK;
it is not a copy of a proprietary Actor. Lockfile dependency versions are part of
the reproducible development checkout. Additional code/assets require their own
inventory entries before integration.
