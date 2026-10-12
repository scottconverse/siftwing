# Explicit browser research through Ask

Ask now imports the research service's `browserResearchSchema`, retains the parsed optional plan in its run input and `INPUT.json`, and forwards that same plan to `research.create`. This is orchestration glue over the existing question lifecycle and the research-owned Wagalo/Wigolo browser adapter. It does not introduce a second URL policy or renderer.

The optional `browser` object accepts one to four canonically unique, credential-free public HTTP(S) URLs without fragments. Its limits are `maxRequests` 1–100 (default 40 per render), `maxTotalBytes` 1–20,000,000 (default 10,000,000 aggregate research bytes), `maxResponseBytes` 1–2,000,000 (default 2,000,000), and `timeoutMs` 1,000–60,000 (default 20,000). Unknown executable/profile fields and private URLs are rejected before research dispatch. Omitting the object preserves the prior workflow and forwards no browser option. Research owns actual rendering, conservative interrupted-attempt accounting and non-replay policy.

The focused `tests/questions-browser.test.mjs` uses the real Platform and Ask controller with a small controlled research child. It checks durable exact-plan retention, exact child forwarding, pre-dispatch rejection, unchanged omitted-browser behavior, and cancellation that waits for the child's settlement. Extraction and synthesis entry points deliberately throw if invoked. There is no real browser launch, acquisition, network, model or OCR activity in this verification.

Command: `node --test tests/questions-browser.test.mjs`.

- RED: one failure, zero passes, zero skips; 151.2725 ms. The valid explicit browser plan was rejected as the unknown `browser` key before implementation.
- GREEN: one pass, zero failures, zero skips; 259.6152 ms after shared-schema import and forwarding.
- `node --check packages/questions/jobs.ts` passed.

These checks qualify the Ask forwarding boundary. They do not qualify a live Ask browser workflow, native browser cancellation or public-source acquisition. Parent-owned shared HTTP/MCP/CLI schemas and UI wiring are separate integration work.
