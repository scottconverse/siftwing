# Explicit browser sources in Research and Ask

Unpublished development draft, 2026-10-12.

Research and Ask now accept the same optional strict `browser` plan. The console exposes up to four explicit public URLs, requests per rendered source, aggregate response bytes, bytes per response and timeout per render. Blank browser URLs keep ordinary acquisition. Selected URLs also become seeds; the collector renders only those URLs through the existing Wagalo/Wigolo-backed managed renderer. Native selected records PDFs retain their original-byte download route and record an explicit browser omission.

This is composition of existing services, not another browser engine or network policy. Research owns validation and durable attempt accounting; Ask imports its schema and forwards the parsed plan. HTTP, CLI and MCP share the operation schema. Public MCP creation names remain `siftwing_research` and `siftwing_ask`.

Rendered DOM and original HTTP response evidence remain separate. Results remain PARTIAL and do not verify semantic support. The console reports charged allowance separately from known actual bytes. Failed or interrupted attempts keep conservative reservations and are not automatically rerendered during recovery. Service shutdown settles question/research work before closing its owned renderer and guarded transport.

## Focused verification

Two subagents independently implemented research composition and Ask forwarding. Their respective focused fixtures passed one test each: research 334.6303 ms, Ask 259.6152 ms, no failures or skips. Detailed scope and attribution are in [research-browser-verification.md](research-browser-verification.md) and [questions-browser-verification.md](questions-browser-verification.md).

The root's one additional shared-boundary fixture passed: `node --test tests/research-browser-transports.test.mjs`, one passed, no failures or skips, 254.748 ms test duration (604.6228 ms total). It uses real Platform/EvidenceStore, the default Research factory, authenticated loopback HTTP and the real MCP SDK with an injected renderer/discovery. It verifies public tool schemas, private URL/arbitrary executable denial before dispatch, a retained DOM packet with separate originals and exact byte accounting, served Ask/Research control IDs, and shutdown waiting for an active renderer fixture to settle. No public network, actual Chromium, model or OCR work runs in this check.

The first launch hit measured sandbox `connect EACCES` on loopback. The authorized native retry exposed a fixture error: it expected nonexistent `siftwing_research_create`/`siftwing_ask_create` names. The fixture was corrected to the existing public names and then passed. Neither failure is claimed as a product RED or a browser-runtime failure. No aggregate suite was run.

## Qualification limits

Existing native Chromium, cancellation and managed-install receipts qualify their documented earlier slices. They do not qualify this new browser-through-Research-to-Ask path. Live JavaScript research, native-PDF overlap, hard process crash and an actual browser-derived cited answer remain unverified. The latest local application ZIP predates this integration and its console changes; it is not a package of the current draft. No public push, release or whole-product acceptance is claimed. Box B remains deferred to Scott.
