# Discovery and deterministic extraction verification

This slice reuses Wagalo's guarded, pinned-DNS HTTP/cancellation implementation and Wigolo's actual DuckDuckGo, Mojeek, Wikipedia parsers, reciprocal rank fusion, URL unwrapping, robots/politeness helpers, strict URL guard, Readability/Markdown, metadata, table/grid/list and structured-data extractors. `packages/discovery/source-origins.json` records every selected source file, pinned commit, original and adapted SHA-256, and adaptations. New service code composes those components, preserves evidence, and persists offline search pages. No browser, challenge solving, OCR/PDF, provider/model pipeline or neural ranking is implemented by this slice.

## Measured deterministic checks

Parent milestone baseline before edits: GREEN 23, fail 0, skipped 0, duration 21391.1072 ms; original output `../outputs/Siftwing-M3-baseline.txt`.

Final command: `node --test tests/discovery-service.test.mjs tests/discovery.test.ts`. Exit 0. Exact final output:

```text
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (69.1478ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (193.0415ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (186.454ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (413.2661ms)
✔ robots named agent rules block acquisition without fetching disallowed source (73.3927ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (168.174ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (220.9051ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (185.7059ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.9313ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2437.3774
```

Tests inject a per-instance HTTP transport and public DNS resolver; those are constructor-only hooks, inaccessible through public tool arguments. The actual selected upstream parsers and extraction functions run on the fixture bodies. Source tests retain original bytes and full extracted text before returning a bounded excerpt, then extract author/date, table cells and JSON-LD offline. Exact text locators refer to retained extracted text; structured fields claim only document-level attribution. They do not claim source-byte offsets.

## Test-first evidence

Implementation began with a factory stub. No existing test was weakened. Original test-first failures and subsequent greens:

| Command / change | Observed RED | Subsequent GREEN |
|---|---|---|
| `node --test tests/discovery-service.test.mjs`; search factory | tests 1, pass 0, fail 1, skipped 0, duration 213.0308 ms; `AssertionError [ERR_ASSERTION]`, actual `undefined`, expected `function`, strictEqual, at test line 15:13 | same file plus `tests/discovery.test.ts`: tests 2, pass 2, fail 0, skipped 0, duration 9385.2781 ms |
| `node --test --test-name-pattern='fetch retains' tests/discovery-service.test.mjs`; acquisition | tests 1, pass 0, fail 1, skipped 0, duration 1602.6604 ms; actual `undefined`, expected `function`, strictEqual, at test line 24:13 | combined files: tests 3, pass 3, fail 0, skipped 0, duration 6134.3536 ms |
| `node --test tests/discovery-service.test.mjs`; named-agent robots precedence | tests 5, pass 4, fail 1, skipped 0, duration 1548.6432 ms; `Missing expected rejection`, expected `/robots/i`, operator rejects, at test line 21:6 | tests 5, pass 5, fail 0, skipped 0, duration 3270.5033 ms |
| Same command; preserve explicit order and actual per-host concurrency | tests 7, pass 5, fail 2, skipped 0, duration 4192.2245 ms; order assertion actual false expected true at 21:78; host concurrency `2 !== 1` at 27:136 | combined files: tests 8, pass 8, fail 0, skipped 0, duration 1574.4285 ms; further cancellation/close verification GREEN8 duration 2508.4178 ms |

The line numbers above refer to the file at each RED run, before later test additions. All AssertionError stacks included `Test.run (node:internal/test_runner/test:1409:7)` and `startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)`.

Live HTTP inspection identified a Mojeek CAPTCHA returned with status 200. Before fixing classification, the additional deterministic command `node --test --test-name-pattern='HTTP 200 CAPTCHA' tests/discovery-service.test.mjs` exited 1:

```text
✖ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (84.3293ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 919.9561

AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
'empty' !== 'blocked'
at TestContext.<anonymous> (.../tests/discovery-service.test.mjs:13:84)
at async Test.run (node:internal/test_runner/test:1409:7)
at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3)
generatedMessage: true; code: ERR_ASSERTION; actual: empty; expected: blocked;
operator: strictEqual; diff: simple
```

The selected pure Wigolo interstitial title/template detector now marks the observed `Captcha` title and `captcha-wrap` template as blocked. No fingerprint rotation, retries to evade the wall, interactive solver or browser was added. The final GREEN9 output above follows that RED.

## Live network observations

`docs/discovery-live-check.json` records a real, non-injected network run at 2026-10-12T04:27:47.450Z using the generic query **Node.js file system documentation**. This is acquisition/discovery wiring evidence, not a Longmont quality benchmark:

- DuckDuckGo: 9 results, status ok, 817 ms.
- Mojeek: status blocked, `ENGINE_CHALLENGE`, 432 ms. Its observed 200 HTML has a Captcha title and challenge template. It contributed no results.
- Wikipedia: status empty, 89 ms, for that specific query. It contributed no results.
- Coverage: requested 3, successful HTTP/parser outcomes 2, contributing engines 1, empty 1, failed 1. Backend is Wigolo; underlying provider is reported unknown rather than inferred.
- Official Node documentation: status 200, robots checked, 426141 retained extracted characters; original bytes SHA-256 `6d9c4ac5b87a3dcdab2f31258e05fee8b797d05403584a5b32fe1e150625ed52`; text SHA-256 `9d7b9ffb5dd1748a07353b98c0fd09e1d55c71cd9202fcbfd38557325a2dd635`. Full extraction precedes the 300-character returned excerpt. Original evidence and bytes remain in the independent temporary live-run data directory; the repository report records their identity and hashes.

## Policy and boundaries

General default order is DuckDuckGo then Mojeek. Wikipedia is entity-only or an explicitly named engine. Explicit named order is preserved. Search uses sequential engine calls, maximum 10 parsed results per engine, 7-second bounded requests, and signed persistent offline paging. Snapshots and acquired sources have separate identities. Search caching is five minutes; acquisition caching ten minutes, with ETag/Last-Modified conditional refresh retaining original identity on 304.

Source HTTP uses one active request per origin, a stable user-agent, default one-second start spacing, selected named robots rules, bounded Crawl-delay/Retry-After, up to five redirects, and pinned validated DNS addresses. Sources require robots access outcomes, reject URL credentials and private/reserved addresses including normalized IPv4-compatible/mapped IPv6, and cap original bodies at 2 MB. Unsupported media types, including PDF, fail explicitly. Plain UTF-8 text/HTML/XML/JSON are supported; alternate character encodings are not currently decoded. Thin shells/challenge-looking source bodies are retained as partial and warned about rather than silently claimed complete. Successful source extraction remains untrusted evidence, not fact-checked content.

Cancellation aborts actual streamed transport, releases per-host leases, rejects pending operation writes, and leaves no evidence for cancelled/oversized fixtures. OS DNS lookup and bounded synchronous HTML parsing themselves cannot be preempted; the abort signal is checked before subsequent transport and persistence. Search provider availability, entity coverage, quality recall, alternate encodings, PDF/OCR, browser-required pages and neural ranking remain separate acceptance work. No LC21–LC25 holdout questions were used to tune this implementation or live probe.
