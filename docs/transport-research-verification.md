# Research transport integration verification

## Scope

The existing HTTP/CLI/MCP dispatcher now exposes source discovery, public source acquisition, deterministic retained-source extraction, durable research controls/results/export, full retained-evidence search, and named collection create/list/get/add/pin/export. A new console workspace calls those same operations. The service owns discovery/research lifetimes where it constructs them; externally supplied services remain caller-owned. Research jobs use the platform run history and cancellation, rather than another transport-owned job database.

The implementation reuses Wagalo's Ajv compiled-schema validation and SDK cancellation forwarding patterns. Exact source origins are in `apps/research-source-origins.json`; the substantial discovery, research and evidence implementation reuse is recorded separately by those modules. The console itself is new integration glue.

## Evidence boundaries

Transport seam tests use injected service implementations to establish dispatch, validation and cancellation propagation. The final integration test runs the real reused discovery/extraction/research modules, actual SQLite stores, a real loopback HTTP server, and actual MCP SDK initialization/tool calls. Its acquisition transport supplies recorded HTML and engine responses. It is **not** evidence that external search providers worked live. The original Actor transport tests continue to execute real Actor subprocesses and local source acquisition.

Search listings are separate from acquired source evidence. Full bytes/text are retained before response excerpts. Research packets expose exact passage locators and explicitly say semantic support is not verified. Missing sources, partial extraction and discovery failures remain visible. Synthesis, model selection, browser rendering, OCR, arbitrary selectors and model-based schema extraction are outside this slice and not advertised as supported.

## TDD and preservation

Checkpoint before edits: `ed47049` on the existing branch, with the previous 23-test suite green. The root agent independently reran that baseline with `npm test`; its complete output follows. The transport agent also ran `node --test tests/*.test.*` before edits: tests 23, pass 23, fail 0, cancelled/skipped/todo 0, duration_ms 13311.6342. Both baselines included the existing experimental TypeScript-strip warning from syntax verification.

Three behavioral RED/GREEN cycles established missing discovery/research interface dispatch, missing named-collection access, and absent physical MCP cancellation propagation. RED failures were assertions on the required behavior, not import errors. Their captured outputs follow verbatim. Output redirection preserves the test runner report; the combined PowerShell capture command's final status belongs to `Get-Content`, so the runner counts—not that shell status—establish RED or GREEN.

## Security and falsification

- Shared compiled validation rejects unsupported categories/engines/extraction modes, unknown fields, fractional counts and excessive budgets before invoking services.
- New operations remain behind the existing bearer authentication and Host/Origin controls.
- The console uses DOM text nodes, not source HTML insertion. Export filenames derive from opaque run/collection identities; agents receive data rather than arbitrary filesystem-write paths.
- API tokens remain local runtime values and are not inserted into source or served bundles. New error responses contain stable codes without logging request arguments or tokens.
- Actual SDK cancellation now reaches discovery signals. Stdio requests pass cancellation into their HTTP proxy; direct HTTP disconnects abort discovery work. Durable research creation remains detached and is stopped through shared run controls.
- Forged cursor, unsupported schema/category, invalid count, cross-origin, unauthenticated, and no-source paths are exercised in the wider suite. Offline exports make no acquisition requests.
- Dependency audit is owned by the root agent; it installed pinned Ajv and extraction dependencies and reported zero audit findings before integration.

## UI verification handoff

Console behavior includes empty/loading/error/partial/source-inspection states, research budgets/progress/pause/resume/cancel, retained requirements/passages/access gaps/engine receipts, JSON/Markdown downloads, named collections, pinning and retained-source search. Static JavaScript syntax checks passed. Desktop/mobile browser behavior and console diagnostics are independently verified by the root agent; this report does not infer those observations from markup or tests.

The existing Actor console remains available. API/CLI/MCP operation names come from one shared catalog; the CLI help now derives its list from that catalog. No commits or pushes were performed by this transport agent.

## Captured execution output
## Baseline — npm test (root independent run)

```text

> siftwing@0.1.0-dev.1 test
> node --test tests/*.test.*

(node:56180) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (1.2252ms)
✔ public-tree scanner detects private keys but permits credential references (0.665ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (209.0446ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (2.3323ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (27.4199ms)
✔ evidence get and page detect modified extracted text without matching stored hash (22.1617ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (26.7789ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (6283.0389ms)
✔ Actor registry is persistent across restart (18.1276ms)
✔ Actor run refuses changed source revision (16.5187ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (11.0484ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (10931.5082ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (1433.3213ms)
✔ abort and timeout stop live Actor and its child without late writes (5379.2066ms)
✔ schedule fires once and webhook outbox retries after restart (665.8792ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (1489.096ms)
✔ real Apify Actor persists dataset, records and task after restart (631.5036ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (85.3709ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (7034.8569ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (90.7919ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (42.1802ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (663.992ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (563.8131ms)
ℹ tests 23
ℹ suites 0
ℹ pass 23
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 21391.1072

```

## RED — node --test tests/research-transports.test.mjs *> work/research-transports-red.txt; Get-Content work/research-transports-red.txt

```text
✖ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (64.3091ms)
✖ HTTP research controls share durable runs and return honest partial packets (32.234ms)
✖ real MCP exposes discovery/research and sends invalid inputs as tool errors (71.3653ms)
ℹ tests 3
ℹ suites 0
ℹ pass 0
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 596.8875

✖ failing tests:

test at tests\research-transports.test.mjs:43:1
✖ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (64.3091ms)
  AssertionError [ERR_ASSERTION]: {"error":"Unknown operation"}
  
  404 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-transports.test.mjs:46:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 404,
    expected: 200,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\research-transports.test.mjs:54:1
✖ HTTP research controls share durable runs and return honest partial packets (32.234ms)
  AssertionError [ERR_ASSERTION]: {"error":"Unknown operation"}
  
  404 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-transports.test.mjs:57:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 404,
    expected: 200,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\research-transports.test.mjs:67:1
✖ real MCP exposes discovery/research and sends invalid inputs as tool errors (71.3653ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  
    assert.ok(list.tools.some(tool => tool.name === 'research_create'))
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-transports.test.mjs:72:49)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

```

## GREEN — node --test tests/research-transports.test.mjs *> work/research-transports-green.txt; Get-Content work/research-transports-green.txt

```text
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (142.9716ms)
✔ HTTP research controls share durable runs and return honest partial packets (89.4052ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (92.5693ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 948.1252

```

## Collection RED — node --test tests/research-transports.test.mjs *> work/research-collections-red.txt; Get-Content work/research-collections-red.txt

```text
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (141.0129ms)
✔ HTTP research controls share durable runs and return honest partial packets (92.5643ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (109.4807ms)
✖ named collections retain searchable evidence and export it offline across the same HTTP contract (91.1853ms)
ℹ tests 4
ℹ suites 0
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1259.751

✖ failing tests:

test at tests\research-transports.test.mjs:78:1
✖ named collections retain searchable evidence and export it offline across the same HTTP contract (91.1853ms)
  AssertionError [ERR_ASSERTION]: {"error":"Unknown operation"}
  
  404 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-transports.test.mjs:83:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 404,
    expected: 200,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## Collection GREEN — node --test tests/research-transports.test.mjs *> work/research-collections-green.txt; Get-Content work/research-collections-green.txt

```text
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (166.6433ms)
✔ HTTP research controls share durable runs and return honest partial packets (94.7526ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (113.3849ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (87.8874ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1312.9504

```

## Cancellation RED — node --test tests/research-transports.test.mjs *> work/research-cancellation-red.txt; Get-Content work/research-cancellation-red.txt

```text
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (278.4817ms)
✔ HTTP research controls share durable runs and return honest partial packets (152.1134ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (162.414ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (184.3078ms)
✖ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (2160.0722ms)
ℹ tests 5
ℹ suites 0
ℹ pass 4
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4221.9602

✖ failing tests:

test at tests\research-transports.test.mjs:91:1
✖ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (2160.0722ms)
  AssertionError [ERR_ASSERTION]: MCP cancellation must reach the actual acquisition signal
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/research-transports.test.mjs:104:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## Cancellation GREEN — node --test tests/research-transports.test.mjs *> work/research-cancellation-green.txt; Get-Content work/research-cancellation-green.txt

```text
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (229.4579ms)
✔ HTTP research controls share durable runs and return honest partial packets (156.4576ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (171.1886ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (153.4049ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (144.6502ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2087.5361

```

## Real-service integration — node --test tests/research-transports.test.mjs *> work/research-transports-integration.txt; Get-Content work/research-transports-integration.txt

```text
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (107.2966ms)
✔ HTTP research controls share durable runs and return honest partial packets (73.3119ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (77.7133ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (50.5724ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (73.789ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (168.4655ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1792.8778

```

## Original transport preservation — node --test tests/transports.test.mjs *> work/transports-m3-preservation.txt; Get-Content work/transports-m3-preservation.txt

```text
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (1071.1674ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (2328.7295ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (105.4758ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (67.8782ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (800.4889ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (702.7323ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 6377.1063

```

## Full suite — node --test tests/*.test.* *> work/transports-m3-full.txt; Get-Content work/transports-m3-full.txt

```text
(node:35064) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (5.6944ms)
✔ public-tree scanner detects private keys but permits credential references (3.0324ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (848.2241ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (49.5959ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (44.0922ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (104.6828ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (71.1315ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (299.7503ms)
✔ robots named agent rules block acquisition without fetching disallowed source (81.2462ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (92.1421ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (127.3928ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (53.8047ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (2.8184ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (34.4128ms)
✔ evidence get and page detect modified extracted text without matching stored hash (32.1442ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (59.925ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (2469.1544ms)
✔ Actor registry is persistent across restart (40.0947ms)
✔ Actor run refuses changed source revision (32.7328ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (34.1396ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (3821.7995ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (2637.7739ms)
✔ abort and timeout stop live Actor and its child without late writes (9143.4659ms)
✔ schedule fires once and webhook outbox retries after restart (1955.7788ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (4503.5366ms)
✔ real Apify Actor persists dataset, records and task after restart (2176.6902ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (83.4364ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (83.4322ms)
✔ research refuses requirement support referencing absent retained evidence (60.0787ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (284.7329ms)
✔ research active deadline budget persists across pause and resume (249.067ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (97.7677ms)
✔ partial source matching all requirements remains PARTIAL (71.5952ms)
✔ research passage offsets match retained source after trimming whitespace (3.2637ms)
✔ research uses generic planning unless legal mode is explicitly requested (7.0458ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (150.0761ms)
✔ HTTP research controls share durable runs and return honest partial packets (103.7768ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (129.9522ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (88.0443ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (118.3315ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (271.4584ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (157.9732ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (769.1136ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (3185.2371ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (180.2979ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (126.8293ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (1576.5098ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (1630.3479ms)
ℹ tests 48
ℹ suites 0
ℹ pass 48
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 26175.3858

```

