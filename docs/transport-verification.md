# Transport verification — October 11, 2026

## Scope and source reuse

`apps/mcp-adapter.mjs` adapts Wagalo's `src/lib/wagalo/streamable.ts` SDK server setup, per-session transport registry, 64-session capacity, idle expiry, stateless transport lifecycle, and list/call handlers. `apps/mcp.mjs` uses the same actual MCP SDK over stdio but proxies work to the HTTP service, avoiding a second process owning the platform database. Wagalo's MCP handler and Wigolo's structural JSON response approach inform the shared result envelope. Upstream provenance and licenses are recorded in the repository source manifest and notices.

The HTTP, CLI and small native console are new integration glue. Crawlee Cloud's original API/console depends on Fastify, PostgreSQL, Redis and Next.js. It cannot directly drive the native backend without adapters; its Actor/run/dataset/task/schedule/webhook workflows are retained rather than claiming the full upstream dashboard was ported. Crawlee schema and webhook-template reuse lives in `packages/platform/vendor/`, owned by the platform implementation.

## Observed execution

Command: `node --test tests/transports.test.mjs` from the repository root, Node 24.21.0, Windows. Local loopback connections were denied by the ordinary tool sandbox (`connect EACCES 127.0.0.1`); the same test command was approved outside that sandbox. This was a test-execution restriction, not an application permission or authentication failure.

The first unrestricted integration run reported **2 passed, 2 failed**. The failures exposed a test Actor name incompatible with the reused Crawlee schema and an Apify SDK storage configuration attempting cloud authentication. The name was corrected to `shared-actor`. The platform implementation corrected SDK local-storage configuration. A subsequent run reported **4 passed, 1 failed** while SDK lifecycle fixes were still in progress. The final transport run reported:

```text
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets
✔ HTTP Actor execution returns persistent dataset and abort controls same run
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP
✔ HTTP evidence import preserves raw bytes and signed offline pagination
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform
tests 6
pass 6
fail 0
duration_ms 3973.9151
```

This report records integration failures and repairs; it does not claim the entire transport implementation followed a strict failing-test-first sequence. The tests execute real local servers, SDK transports and Actor child processes. They do not replace actual browser interaction or establish the whole product's research quality.

## Interface behavior

- Service binds only to IPv4/IPv6 loopback; bearer authentication protects HTTP/MCP operations. Host and Origin checks reject cross-origin and arbitrary-host requests. Tokens are not inserted in the served console or printed in logs.
- Console fetches the shared `/v1/tools/<operation>` API. Its authentication entry is in-memory; no persistent browser token storage is used.
- Version comes from `package.json` in health and MCP server metadata.
- MCP uses official SDK Streamable HTTP sessions at `/mcp/stream`, stateless requests at `/mcp/stateless`, and stdio through `apps/mcp.mjs`.
- Evidence imports explicitly accept caller-supplied raw bytes and text. Automatic Actor completion import requires `sourceUrl`, `bytesBase64` and `text`. Arbitrary dataset rows are not presented as retrieved evidence. Byte and text hashes, retained pages and signed continuation cursors come from the evidence store.
- Console offers Actor registration/input/run, saved Tasks, run inspection/abort, datasets/records/logs, schedules/enable/disable, webhook registration/delivery inspection, and retained evidence paging.

## Limits

Native Actors are trusted code running with service-user permissions; this tier provides lifecycle management, not container isolation. MCP/HTTP currently expose the implemented workbench operations, not future research, OCR, model-picker or Docker-build capabilities. Evidence storage establishes retained provenance, not factual support. Further platform lifecycle/browser verification is recorded separately.
