# Evidence and discovery slice verification

This slice reuses Wagalo's signed paging, retained metadata and SQLite persistence patterns, and Wigolo's RRF implementation. `third-party/imports.json` records upstream commits, complete upstream-file SHA256 values and adaptations. These small imports do not constitute a complete research engine, extractor, provider registry or full Wagalo migration.

`createEvidenceStore(dataDir)` writes immutable snapshot metadata to SQLite and raw acquisition bytes to SHA256-addressed files. `acquire` accepts already acquired bytes and extracted text: it does not fetch a URL or establish that extraction is faithful. Callers supply extraction completeness; omitted completeness defaults to partial. Raw bytes and extracted text have separate hashes. `page` and `readCursor` work offline after restart. Paging does not downgrade source completeness. Offsets are UTF-16 string indices, not PDF page positions. No automatic evidence expiration is imposed by this first gate.

`fuseSearchResults` executes the actual adapted Wigolo reciprocal-rank functions. Its scores describe search relevance, not factual confidence. This first slice does not discover new URLs itself.

## Baseline

Command: `node --test --test-name-pattern='evidence|discovery'` (new empty repository slice).

```text
ℹ tests 0
ℹ suites 0
ℹ pass 0
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 44.6209
```

## Red and green

Command: `node --test tests/evidence.test.ts tests/discovery.test.ts`.

The initial two tests failed on assertions, rather than import failures: retained evidence identity was undefined and fusion returned zero results instead of two. The complete output is captured below and in the development work log. The final run exercises restart, preserved page sizes, distinct hashes, provenance, duplicate search results, exact fusion scores, malformed/forged/expired/wrong-tool/cross-store cursors, invalid offsets and sizes, missing evidence and raw-byte corruption.

The corruption and cursor tests are additional falsification checks against imported behavior; the new acquisition and fusion glue was developed through the recorded assertion-red/green loop. Native SQLite built into Node 24 requires no additional runtime dependency.

## Security and limitations

HTTP(S) source URLs reject embedded credentials. These are provenance identifiers, not network permission decisions; acquisition/fetch code must apply its own network policy. HMAC tokens are scoped to a durable store and paging operation. This module adds no routes, rendering, eval or external packages. Caller-supplied text remains explicitly untrusted evidence. Disk access is internal and uses generated identities and hashes, never a caller-supplied path. SQLite/CAS mutation by another local process is outside the application integrity boundary; raw-byte corruption is detected on read. No AI semantic support validation or OCR was tested in this slice.

## Initial failing output

~~~text
✖ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (2.2769ms)
✖ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (6.2166ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 723.0952

✖ failing tests:

test at tests\discovery.test.ts:4:1
✖ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (2.2769ms)
  AssertionError [ERR_ASSERTION]: fusion retains two unique search results
  
  0 !== 2
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/discovery.test.ts:9:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 2,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\evidence.test.ts:9:1
✖ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (6.2166ms)
  AssertionError [ERR_ASSERTION]: acquisition returns a retained evidence identity
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/evidence.test.ts:15:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
~~~

## Final passing output

~~~text
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (5.2096ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (86.6096ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (656.1004ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1475.4081
~~~

## Extracted-text integrity follow-up

Command for baseline, assertion-red and green: node --test tests/evidence.test.ts tests/discovery.test.ts. Baseline: 3 passing tests; no inherited failures. A test directly modifies the retained SQLite text without updating the acquisition hash. get/page now detect the inconsistency. This detects accidental or one-field mutation; an attacker rewriting both text and its hash is outside this hash-only integrity guarantee.

### Red output

~~~text
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.9344ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (30.7788ms)
✖ evidence get and page detect modified extracted text without matching stored hash (45.5607ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (56.7454ms)
ℹ tests 4
ℹ suites 0
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 497.1485

✖ failing tests:

test at tests\evidence.test.ts:34:1
✖ evidence get and page detect modified extracted text without matching stored hash (45.5607ms)
  AssertionError [ERR_ASSERTION]: Missing expected exception: get must reject altered extraction
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/evidence.test.ts:42:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: /EVIDENCE_INTEGRITY_ERROR/,
    operator: 'throws',
    diff: 'simple'
  }
~~~

### Green output

~~~text
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.3304ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (33.5386ms)
✔ evidence get and page detect modified extracted text without matching stored hash (45.1791ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (58.2826ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 466.5603
~~~
