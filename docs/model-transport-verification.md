# Shared model transport verification

The existing operation manifest/dispatch now exposes explicit model connections, native inventory, frozen resident routes, text generation, receipt inspection, memory admission, owner-requested load/unload and read-only hardware doctor through the same authenticated HTTP/CLI/MCP service. Service startup performs no native inventory, model load, hardware probe or generation. Environment credentials stay server-side; the API carries reference names only.

The transport uses the selected Wigolo-backed broker and hardware components, with no new dependency or job store. A default broker is service-owned and closed before platform storage; an injected broker remains caller-owned. Client disconnection/MCP cancellation propagates into the operation. An HTTP cancellation does not prove provider computation stopped immediately.

Read before modification: apps/server.mjs, apps/operations.mjs, apps/cli.mjs, apps/mcp-adapter.mjs, broker/hardware factories and adjacent transport tests. Baseline initially failed at the environment boundary: all 12 transport tests could not connect to temporary loopback servers under the restricted execution context. The same unchanged tests passed with network-enabled execution. This is recorded separately from the new assertion failures.

TDD: model creation initially returned Unknown operation (404 instead of 200), invalid-family validation returned 404 instead of 400, and real MCP tools/list lacked model_inventory. After integration all three checks passed. Hardware doctor separately failed at the absent operation before implementation; all four resulting tests passed. Exact outputs follow.

Falsification: wrong credentials are rejected before dispatch; invalid families/token bounds are rejected by the shared schemas; low-memory fixture load is denied with an inspectable admission receipt and no provider load call. Exact requested reasoning/instance values survive transport; unreported actual reasoning stays null. A hardware override changes policy while preserving measured capacity, detected profile and unknown GPU path. These are fixtures, not live model-generation or two-machine evidence.

Security: existing loopback/Host/origin/Bearer checks cover new routes. Model origins are explicitly configured trusted model services; they are separate from the public-source SSRF boundary. Secret reference names are constrained; values are resolved only in the server. No rendering/eval/dependency was added by this slice. Load/unload receipts remain ephemeral, default invocation scheduler hardware details may remain unknown, integrated evidence synthesis and broader hosted/CLI adapters are still open.

The selected halo/qwen3.8-27b-q6-fast model is authorized by Scott, but loading remains deferred during gaming. No real model load/unload/generation was used to verify this slice.

The first wider run imported the newly added broker lifecycle assertions while their TDD fix was still in progress; those three assertions failed. After the agent finished and froze its change, the wider rerun passed. The two runs are retained separately. Larger OCR tests and unfinished model-picker VM tests were explicitly excluded, so these are completed-slice checks rather than the full acceptance suite.

## Siftwing-model-transport-baseline.txt

Command (logs redirected to the named output file):

```powershell
node --test tests/research-transports.test.mjs tests/transports.test.mjs
```

```text
✖ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (115.9699ms)
✖ HTTP research controls share durable runs and return honest partial packets (80.2793ms)
✖ real MCP exposes discovery/research and sends invalid inputs as tool errors (70.3456ms)
✖ named collections retain searchable evidence and export it offline across the same HTTP contract (78.3794ms)
✖ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (64.1394ms)
✖ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (86.2753ms)
✖ HTTP enforces auth/origin, validates arguments and exposes console without secrets (1116.7567ms)
✖ HTTP Actor execution returns persistent dataset and abort controls same run (109.859ms)
✖ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (107.4314ms)
✖ HTTP evidence import preserves raw bytes and signed offline pagination (81.6658ms)
✖ HTTP Actor fetch imports actual source bytes into retained evidence automatically (78.1154ms)
✖ real MCP SDK stdio proxy and CLI access the same authenticated platform (991.8787ms)
ℹ tests 12
ℹ suites 0
ℹ pass 0
ℹ fail 12
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3738.7279

✖ failing tests:

test at tests\research-transports.test.mjs:46:1
✖ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (115.9699ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62970
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62970
    }
  }

test at tests\research-transports.test.mjs:57:1
✖ HTTP research controls share durable runs and return honest partial packets (80.2793ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62972
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62972
    }
  }

test at tests\research-transports.test.mjs:70:1
✖ real MCP exposes discovery/research and sends invalid inputs as tool errors (70.3456ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62974
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62974
    }
  }

test at tests\research-transports.test.mjs:81:1
✖ named collections retain searchable evidence and export it offline across the same HTTP contract (78.3794ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62976
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62976
    }
  }

test at tests\research-transports.test.mjs:94:1
✖ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (64.1394ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62980
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62980
    }
  }

test at tests\research-transports.test.mjs:110:1
✖ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (86.2753ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62987
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62987
    }
  }

test at tests\transports.test.mjs:32:1
✖ HTTP enforces auth/origin, validates arguments and exposes console without secrets (1116.7567ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62978
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62978
    }
  }

test at tests\transports.test.mjs:43:1
✖ HTTP Actor execution returns persistent dataset and abort controls same run (109.859ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62985
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62985
    }
  }

test at tests\transports.test.mjs:57:1
✖ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (107.4314ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62990
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62990
    }
  }

test at tests\transports.test.mjs:67:1
✖ HTTP evidence import preserves raw bytes and signed offline pagination (81.6658ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62992
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62992
    }
  }

test at tests\transports.test.mjs:80:1
✖ HTTP Actor fetch imports actual source bytes into retained evidence automatically (78.1154ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:62994
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 62994
    }
  }

test at tests\transports.test.mjs:96:1
✖ real MCP SDK stdio proxy and CLI access the same authenticated platform (991.8787ms)
  TypeError: Cannot read properties of undefined (reading 'data')
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/transports.test.mjs:103:115)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
```

## Siftwing-model-transport-baseline-network.txt

Command (logs redirected to the named output file):

```powershell
node --test tests/research-transports.test.mjs tests/transports.test.mjs
```

```text
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (129.1635ms)
✔ HTTP research controls share durable runs and return honest partial packets (121.6168ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (114.4965ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (82.2812ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (105.2797ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (257.9647ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (803.306ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (2374.9322ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (113.1926ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (81.6228ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (1105.8669ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (1260.2041ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 6823.6126
```

## Siftwing-model-transports-red.txt

Command (logs redirected to the named output file):

```powershell
node --test tests/model-transports.test.mjs
```

```text
✖ authenticated HTTP model operations retain exact routes and measured invocation receipts (426.7688ms)
✖ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (83.8601ms)
✖ real MCP advertises and executes the same model catalog without residency mutations (136.4915ms)
ℹ tests 3
ℹ suites 0
ℹ pass 0
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1543.7967

✖ failing tests:

test at tests\model-transports.test.mjs:32:1
✖ authenticated HTTP model operations retain exact routes and measured invocation receipts (426.7688ms)
  AssertionError [ERR_ASSERTION]: {"error":"Unknown operation","code":"OPERATION_FAILED"}
  
  404 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-transports.test.mjs:35:10)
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

test at tests\model-transports.test.mjs:53:1
✖ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (83.8601ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  404 !== 400
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-transports.test.mjs:57:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 404,
    expected: 400,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\model-transports.test.mjs:71:1
✖ real MCP advertises and executes the same model catalog without residency mutations (136.4915ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  
    assert.ok((await client.listTools()).tools.some(tool => tool.name === 'model_inventory'))
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-transports.test.mjs:76:10)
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

## Siftwing-doctor-transport-red.txt

Command (logs redirected to the named output file):

```powershell
node --test --test-name-pattern='hardware doctor' tests/model-transports.test.mjs
```

```text
✖ hardware doctor separates detected capacity from an explicit profile override without changing hardware (287.8624ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 775.096

✖ failing tests:

test at tests\model-transports.test.mjs:84:1
✖ hardware doctor separates detected capacity from an explicit profile override without changing hardware (287.8624ms)
  AssertionError [ERR_ASSERTION]: {"error":"Unknown operation","code":"OPERATION_FAILED"}
  
  404 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-transports.test.mjs:87:10)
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
```

## Siftwing-model-transports-final.txt

Command (logs redirected to the named output file):

```powershell
node --test tests/model-transports.test.mjs
```

```text
✔ authenticated HTTP model operations retain exact routes and measured invocation receipts (261.5893ms)
✔ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (47.3889ms)
✔ real MCP advertises and executes the same model catalog without residency mutations (74.3588ms)
✔ hardware doctor separates detected capacity from an explicit profile override without changing hardware (40.042ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 979.7324
```

## Siftwing-model-script-red.txt

Command (logs redirected to the named output file):

```powershell
node --test --test-name-pattern='model picker script' tests/model-transports.test.mjs
```

```text
✖ model picker script is served with the console without exposing credentials or starting a model request (379.1132ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1169.4703

✖ failing tests:

test at tests\model-transports.test.mjs:100:1
✖ model picker script is served with the console without exposing credentials or starting a model request (379.1132ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  401 !== 200
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-transports.test.mjs:103:10)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 401,
    expected: 200,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

## Siftwing-model-transports-final2.txt

Command (logs redirected to the named output file):

```powershell
node --test tests/model-transports.test.mjs
```

```text
✔ authenticated HTTP model operations retain exact routes and measured invocation receipts (466.3576ms)
✔ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (82.8089ms)
✔ real MCP advertises and executes the same model catalog without residency mutations (114.9401ms)
✔ hardware doctor separates detected capacity from an explicit profile override without changing hardware (68.5328ms)
✔ model picker script is served with the console without exposing credentials or starting a model request (52.563ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1669.6099
```

## Siftwing-light-integration.txt

Command (logs redirected to the named output file):

```powershell
$siftwingLightTests=Get-ChildItem tests/*.test.* | Where-Object Name -NotMatch '^(documents|model-console)' | Select-Object -ExpandProperty FullName; node --test --test-concurrency=1 $siftwingLightTests
```

```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (37.4607ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (40.7381ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (40.8641ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (117.5108ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (13.4102ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (2.4024ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (2.9176ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (8.1568ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (2.6625ms)
✔ equivalent native instance config key order does not invalidate a frozen route (1.7775ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (1.4734ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (2.2739ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (3.0155ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (5.7242ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.4874ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (0.6535ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (1.9777ms)
✖ closed broker rejects load, unload and standalone admission before service calls (5.9416ms)
✖ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (9.1615ms)
✖ close during queued load admission waits for probe then prevents every mutation (3.4861ms)
(node:53308) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (2.4652ms)
✔ public-tree scanner detects private keys but permits credential references (1.2859ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (446.3867ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (24.5571ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (29.6247ms)
✔ retained search locates passages using original Unicode character offsets (18.1451ms)
✔ opening a matched retained source requests its original passage offset (5.5306ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (43.2394ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (52.7899ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (41.292ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (232.4023ms)
✔ robots named agent rules block acquisition without fetching disallowed source (45.6346ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (39.3853ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (97.535ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (58.8474ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.9855ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (33.1409ms)
✔ evidence get and page detect modified extracted text without matching stored hash (21.5166ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (35.8642ms)
✔ game-safe admission rejects measured file lower bounds that exceed available memory and unknown runtime estimates (2.8829ms)
✔ readonly Windows probe matches active driver memory, preserves conflicts as unknown and does not infer running models (3.6462ms)
✔ hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification (3.3887ms)
✔ explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification (0.4496ms)
✔ GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory (0.2843ms)
✔ unknown free memory and invalid settings cannot silently authorize a GPU load (0.9065ms)
✔ one physical GPU serializes different models and connections (63.9161ms)
✔ pending cancellation prevents work and active cancellation holds the GPU until the worker settles (29.4579ms)
✔ timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently (29.8023ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (1864.3613ms)
✔ authenticated HTTP model operations retain exact routes and measured invocation receipts (426.2878ms)
✔ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (75.393ms)
✔ real MCP advertises and executes the same model catalog without residency mutations (129.594ms)
✔ Actor registry is persistent across restart (29.8749ms)
✔ Actor run refuses changed source revision (24.4379ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (18.8012ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (3330.7434ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (2567.7917ms)
✔ abort and timeout stop live Actor and its child without late writes (8421.594ms)
✔ schedule fires once and webhook outbox retries after restart (1459.0223ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (2429.5317ms)
✔ real Apify Actor persists dataset, records and task after restart (1117.0197ms)
✔ Python SDK unwraps tool data and sends the actual authenticated Siftwing protocol (519.9511ms)
✔ Python SDK refuses redirects, oversized/non-JSON responses and invalid endpoint credentials without exposing tokens (475.4894ms)
✔ Python SDK uses token file references and real shared retained evidence/collections through HTTP (1043.4258ms)
✔ Python research creation/status/cancel uses the real durable shared run service and aborts fixture discovery work (610.8187ms)
✔ Python SDK translates socket timeout and HTTP errors with bounded metadata, and rejects invalid local parameters (581.3802ms)
✔ Python SDK rejects malformed nested/nonfinite JSON and incorrect service envelopes without raw-body reflection (434.9395ms)
✔ Python convenience helpers map stable Python parameters to the shared tool contract (602.5258ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (51.6146ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (55.7814ms)
✔ research refuses requirement support referencing absent retained evidence (29.8536ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (159.6811ms)
✔ research active deadline budget persists across pause and resume (3050.4887ms)
✔ direct Platform close physically interrupts active research before closing its shared database (64.0637ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (79.0662ms)
✔ partial source matching all requirements remains PARTIAL (50.5707ms)
✔ repeated failing discovery does not evade the physical search-call budget (47.8611ms)
✔ explicit seed source is acquired before ranked alternatives consume the fetch budget (46.826ms)
✔ research passage offsets match retained source after trimming whitespace (3.0003ms)
✔ research uses generic planning unless legal mode is explicitly requested (4.3672ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (126.0712ms)
✔ HTTP research controls share durable runs and return honest partial packets (81.7148ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (99.8202ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (77.9078ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (85.908ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (221.0566ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (79.6729ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (634.6486ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (2385.0081ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (119.7548ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (80.4114ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (1230.7404ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (1335.1617ms)
ℹ tests 93
ℹ suites 0
ℹ pass 90
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 49375.7631

✖ failing tests:

test at tests\broker-lifecycle.test.mjs:10:1
✖ closed broker rejects load, unload and standalone admission before service calls (5.9416ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'MODEL_ERROR'
  -   code: 'BROKER_CLOSED'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-lifecycle.test.mjs:12:185)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Hardware observation requires gpus
        at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:10:43)
        at residencyAction (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:100:583)
        at async waitForActual (node:assert:646:5)
        at async strict.rejects (node:assert:769:25)
        at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-lifecycle.test.mjs:12:185)
        at async Test.run (node:internal/test_runner/test:1409:7)
        at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3),
    expected: { code: 'BROKER_CLOSED' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-lifecycle.test.mjs:16:1
✖ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (9.1615ms)
  AssertionError [ERR_ASSERTION]: own residency request receives shutdown cancellation
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-lifecycle.test.mjs:23:9)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\broker-lifecycle.test.mjs:27:1
✖ close during queued load admission waits for probe then prevents every mutation (3.4861ms)
  AssertionError [ERR_ASSERTION]: unsettled admission is still broker work
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-lifecycle.test.mjs:30:260)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

## Siftwing-light-integration-final.txt

Command (logs redirected to the named output file):

```powershell
$siftwingLightTests=Get-ChildItem tests/*.test.* | Where-Object Name -NotMatch '^(documents|model-console)' | Select-Object -ExpandProperty FullName; node --test --test-concurrency=1 $siftwingLightTests
```

```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (27.9638ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (25.9509ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (30.972ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (102.2012ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (6.7348ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (0.6839ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (1.4213ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (1.9492ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (1.2206ms)
✔ equivalent native instance config key order does not invalidate a frozen route (0.7689ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (0.6334ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (1.1277ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (1.7396ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (0.8741ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (0.5298ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (0.513ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (0.8765ms)
✔ closed broker rejects load, unload and standalone admission before service calls (4.4529ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (7.1776ms)
✔ close during queued load admission waits for probe then prevents every mutation (3.7819ms)
(node:45940) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (2.248ms)
✔ public-tree scanner detects private keys but permits credential references (0.652ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (252.9362ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (15.9923ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (18.7903ms)
✔ retained search locates passages using original Unicode character offsets (9.9691ms)
✔ opening a matched retained source requests its original passage offset (3.824ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (35.136ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (33.7515ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (26.8141ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (191.5111ms)
✔ robots named agent rules block acquisition without fetching disallowed source (27.2181ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (24.3032ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (79.3271ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (30.6223ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.2189ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (23.6337ms)
✔ evidence get and page detect modified extracted text without matching stored hash (12.9262ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (25.475ms)
✔ game-safe admission rejects measured file lower bounds that exceed available memory and unknown runtime estimates (1.3508ms)
✔ readonly Windows probe matches active driver memory, preserves conflicts as unknown and does not infer running models (2.1549ms)
✔ hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification (1.9452ms)
✔ explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification (0.3965ms)
✔ GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory (0.2815ms)
✔ unknown free memory and invalid settings cannot silently authorize a GPU load (0.5169ms)
✔ one physical GPU serializes different models and connections (57.8908ms)
✔ pending cancellation prevents work and active cancellation holds the GPU until the worker settles (30.5284ms)
✔ timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently (31.5932ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (1275.4378ms)
✔ authenticated HTTP model operations retain exact routes and measured invocation receipts (267.9312ms)
✔ model transport rejects unauthenticated/invalid calls and exposes memory admission denial before load (46.2652ms)
✔ real MCP advertises and executes the same model catalog without residency mutations (63.7202ms)
✔ hardware doctor separates detected capacity from an explicit profile override without changing hardware (39.5399ms)
✔ Actor registry is persistent across restart (17.5123ms)
✔ Actor run refuses changed source revision (18.7478ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (10.5599ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (2820.8919ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (1459.1765ms)
✔ abort and timeout stop live Actor and its child without late writes (5570.9142ms)
✔ schedule fires once and webhook outbox retries after restart (908.1891ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (2189.2867ms)
✔ real Apify Actor persists dataset, records and task after restart (997.4699ms)
✔ Python SDK unwraps tool data and sends the actual authenticated Siftwing protocol (278.7576ms)
✔ Python SDK refuses redirects, oversized/non-JSON responses and invalid endpoint credentials without exposing tokens (260.6562ms)
✔ Python SDK uses token file references and real shared retained evidence/collections through HTTP (599.1129ms)
✔ Python research creation/status/cancel uses the real durable shared run service and aborts fixture discovery work (337.4409ms)
✔ Python SDK translates socket timeout and HTTP errors with bounded metadata, and rejects invalid local parameters (350.3604ms)
✔ Python SDK rejects malformed nested/nonfinite JSON and incorrect service envelopes without raw-body reflection (271.9403ms)
✔ Python convenience helpers map stable Python parameters to the shared tool contract (465.1243ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (30.6389ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (44.7222ms)
✔ research refuses requirement support referencing absent retained evidence (17.971ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (108.4402ms)
✔ research active deadline budget persists across pause and resume (3032.1469ms)
✔ direct Platform close physically interrupts active research before closing its shared database (46.6148ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (50.5168ms)
✔ partial source matching all requirements remains PARTIAL (31.6452ms)
✔ repeated failing discovery does not evade the physical search-call budget (26.9833ms)
✔ explicit seed source is acquired before ranked alternatives consume the fetch budget (29.9588ms)
✔ research passage offsets match retained source after trimming whitespace (1.802ms)
✔ research uses generic planning unless legal mode is explicitly requested (3.6037ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (85.6264ms)
✔ HTTP research controls share durable runs and return honest partial packets (69.9148ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (77.4922ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (77.6805ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (86.9288ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (188.9249ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (103.5438ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (553.0763ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (1920.9828ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (77.0598ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (44.5086ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (748.9784ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (778.2647ms)
ℹ tests 94
ℹ suites 0
ℹ pass 94
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 35626.1466
```
