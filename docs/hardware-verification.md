# Hardware and shared inference verification

This module separates readonly hardware observation, selected policy and verified inference. Detection never establishes a working Vulkan/CUDA/model path. No device setting changed and no model downloaded, loaded, unloaded or swapped. Actual RTX second-machine behavior remains NOT VERIFIED.

## Reuse

Actual Wigolo ConcurrencySlots from src/daemon/rest/limits.ts is extracted and adapted for native Node type stripping. Its settle-before-release rule is preserved. Queue, hardware detection, policy and admission are new glue because upstream tool profiles, container resource settings and automatic model selection do not implement this policy. Exact pinned sources and hashes are in packages/hardware/source-origins.json. Existing Crawlee Actor lifecycle stays shared; no alternate Actor scheduler introduced.

## Contracts and limitations

probeHardware() reads OS cores/RAM, Windows active GPU plus matching 64-bit driver registry memory, optional nvidia-smi memory and PATH command availability. Runtime not on PATH means installed unknown; it does not mean absent. Windows CIM failure creates a warning and unknown GPU capacity. Conflicting registry capacities stay unknown. AdapterRAM is ignored because it truncates capacities above 4GB. Linux NVIDIA telemetry works; AMD Linux GTT/VRAM detection is not implemented yet and remains unknown, not inferred from RAM. GPU free memory on this AMD system remains unknown.

resolveHardwareProfile(observation,overrides) preserves detected capacity. Allowed policy overrides: profile generic/strix-halo-128/nvidia-16gb, residentOcr, cpuOcrWorkers, contextTokens, modelClass and strongerEngine. Hardware memory cannot be overridden. Context/backend/model defaults are candidate policy only; no backend verification claim. Generic CPU OCR; Strix resident OCR requires explicit opt-in plus estimated fit with 16GiB reserve. Nvidia allows one resident GPU model; any conflicting second model requires explicit operator swap.

preflightGpuOperation() compares observed GPU capacity and measured free memory to explicitly estimated weights/context KV. Missing estimates or free capacity deny. preflightModelLoad() separately checks measured available RAM and virtual memory against file-weight lower bound, estimated overhead/KV and at least 8GiB reserve. Estimates are labelled and cannot become actual allocation receipts. Both are preflight only; third-party runtimes cannot atomically guarantee allocation/residency across check and dispatch.

createInferenceScheduler({hardwareReceipt}) shares one FIFO slot per physical resource key. Local broker connections use local-gpu; explicit remote keys are caller configured and not topology verified. run(args,async({signal,receipt})=>result) returns {result,receipt}; errors retain .receipt. Timeout includes queue time. Pending abort never dispatches. Active abort forwards a signal but keeps the slot until the worker settles. Workers ignoring cancellation can keep the GPU blocked indefinitely; close waits for them rather than asserting a physical stop. Queue has no load/unload/swap or paid fallback behavior. Receipts are returned, not persisted by this module; broker owns durable call receipts.

## Measured native Windows observation

2026-10-12T04:43:02.425Z read-only native probe: Windows 10.0.26300; 32 logical cores; RAM 68,528,967,680 bytes; active AMD Radeon(TM) 8060S Graphics driver 32.0.31041.1004; matching driver-reported GPU usable memory 68,719,476,736 bytes (64GiB). Available RAM 28,596,240,384 bytes; available virtual memory 22,708,760,576 bytes (point-in-time values, not current guarantees). GPU free memory unknown. Detected/effective profile generic because observed capacity is below 96GiB Strix minimum. Ollama command found; lms command not on PATH does not establish whether LM Studio is installed/running. gpuPathVerified=false.

Earlier ordinary CIM tool invocation returned "Access to a CIM resource was not available to the client." Approved readonly native retry succeeded; this is a tool execution boundary, not a Windows GPU-capacity conclusion. All native readings were readonly.

Selected game-time Qwen weight file is 23,362,148,727 bytes (~21.76GiB). Root observed available RAM 26,671,968KiB and available virtual 20,678,952KiB. Admission rejects even zero-overhead estimates with an 8GiB reserve; unknown overhead/KV also denies. No live load attempted.

Native command:
```powershell
node --input-type=module -e "import {probeHardware,resolveHardwareProfile} from './packages/hardware/index.ts'; const observation=await probeHardware(); console.log(JSON.stringify(resolveHardwareProfile(observation),null,2));" *> work/hardware-native-probe.json
```

## Exact TDD evidence

Baseline before hardware edits: node --test tests/*.test.* *> work/hardware-baseline.txt
Full logs below include the baseline warning and every profile/scheduler/admission RED failure. Scheduler first unbounded RED attempt hung on its deliberately missing timeout implementation and was interrupted; no success claimed. A filtered bounded RED then produced the explicit overlap assertion 2 !== 1. Probe inspection test was added after implementation and is regression-only, not claimed TDD.
## hardware-baseline

```text
(node:7152) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (4.0774ms)
✔ public-tree scanner detects private keys but permits credential references (2.227ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (1302.1906ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (94.0033ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (358.096ms)
✔ retained search locates passages using original Unicode character offsets (325.832ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (905.6057ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (392.6032ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (708.1544ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (1073.3431ms)
✔ robots named agent rules block acquisition without fetching disallowed source (673.0373ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (364.4402ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (691.7463ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (1815.5475ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (2.6653ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (388.3613ms)
✔ evidence get and page detect modified extracted text without matching stored hash (341.9979ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (696.983ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (7754.8982ms)
✔ Actor registry is persistent across restart (204.3624ms)
✔ Actor run refuses changed source revision (368.9151ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (342.3485ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (7204.0155ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (3761.0316ms)
✔ abort and timeout stop live Actor and its child without late writes (7791.5865ms)
✔ schedule fires once and webhook outbox retries after restart (2120.4536ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (3536.6488ms)
✔ real Apify Actor persists dataset, records and task after restart (1426.0832ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (1266.7155ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (688.0036ms)
✔ research refuses requirement support referencing absent retained evidence (349.0212ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (1648.4306ms)
✔ research active deadline budget persists across pause and resume (3523.6213ms)
✔ direct Platform close physically interrupts active research before closing its shared database (1038.9533ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (1156.6378ms)
✔ partial source matching all requirements remains PARTIAL (702.3011ms)
✔ repeated failing discovery does not evade the physical search-call budget (369.3596ms)
✔ research passage offsets match retained source after trimming whitespace (6.7375ms)
✔ research uses generic planning unless legal mode is explicitly requested (6.7758ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (1414.1561ms)
✔ HTTP research controls share durable runs and return honest partial packets (2114.6739ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (1741.2589ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (724.6911ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (697.3514ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (2134.555ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (912.0226ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (2313.6551ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (8112.3666ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (705.6717ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (693.2625ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (1789.0493ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (1886.3831ms)
ℹ tests 52
ℹ suites 0
ℹ pass 52
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 29584.896

```

## hardware-profiles-red

```text
✖ hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification (4.8709ms)
✖ explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification (0.4241ms)
✖ GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory (0.2852ms)
✖ unknown free memory and invalid settings cannot silently authorize a GPU load (0.2358ms)
ℹ tests 4
ℹ suites 0
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 185.7613

✖ failing tests:

test at tests\hardware-profiles.test.mjs:7:1
✖ hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification (4.8709ms)
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  
    assert.ok(low.warnings.some(warning => warning.code === 'GPU_MEMORY_BELOW_PROFILE_MINIMUM'))
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hardware-profiles.test.mjs:10:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\hardware-profiles.test.mjs:18:1
✖ explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification (0.4241ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'generic'
  - 'strix-halo-128'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hardware-profiles.test.mjs:20:60)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'generic',
    expected: 'strix-halo-128',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\hardware-profiles.test.mjs:26:1
✖ GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory (0.2852ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 17179869184
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hardware-profiles.test.mjs:32:89)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 17179869184,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\hardware-profiles.test.mjs:40:1
✖ unknown free memory and invalid settings cannot silently authorize a GPU load (0.2358ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hardware-profiles.test.mjs:43:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## hardware-scheduler-red

```text
✖ one physical GPU serializes different models and connections (24.7584ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 222.6037

✖ failing tests:

test at tests\hardware-scheduler.test.mjs:5:1
✖ one physical GPU serializes different models and connections (24.7584ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  2 !== 1
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hardware-scheduler.test.mjs:9:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 2,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## hardware-admission-red

```text
✖ game-safe admission rejects measured file lower bounds that exceed available memory and unknown runtime estimates (1.2952ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 325.7498

✖ failing tests:

test at tests\hardware-admission.test.mjs:4:1
✖ game-safe admission rejects measured file lower bounds that exceed available memory and unknown runtime estimates (1.2952ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/hardware-admission.test.mjs:6:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## hardware-green

```text
✔ game-safe admission rejects measured file lower bounds that exceed available memory and unknown runtime estimates (2.4765ms)
✔ readonly Windows probe matches active driver memory, preserves conflicts as unknown and does not infer running models (4.6437ms)
✔ hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification (2.3946ms)
✔ explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification (0.3037ms)
✔ GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory (0.1948ms)
✔ unknown free memory and invalid settings cannot silently authorize a GPU load (0.5447ms)
✔ one physical GPU serializes different models and connections (68.245ms)
✔ pending cancellation prevents work and active cancellation holds the GPU until the worker settles (30.3636ms)
✔ timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently (29.5868ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 617.1051

```


## Interrupted broader attempt (not green evidence)

A later node --test tests/*.test.* broad run began while broker/document agents were in active TDD. Root stopped this broader validation because the document corpus includes heavier OCR during the user's gaming constraint. Only this agent's exec session 32514 was interrupted by CtrlC; write_stdin confirmed exit_code 1. No other process termination occurred. Its partial output has no suite summary, so no aggregate pass claim is made. Root separately verifies the appropriate light regression set. No further document/wide tests run by this agent.

Partial output follows verbatim; three broker REDs were concurrent implementation work, subsequently reported green by owning agent, which is not counted as this agent's verification.
```text
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (14.1839ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (2.0689ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (2.5289ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (3.5353ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (2.5937ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (1.6694ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (3.1231ms)
✖ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (1.6297ms)
✖ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (0.5252ms)
✖ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.5109ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (1.5585ms)
(node:19672) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (3.0411ms)
✔ public-tree scanner detects private keys but permits credential references (1.0856ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (752.2401ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (86.7065ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (44.6454ms)
✔ retained search locates passages using original Unicode character offsets (25.7203ms)
✔ opening a matched retained source requests its original passage offset (10.9987ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (82.0143ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (83.4589ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (70.737ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (286.3935ms)
✔ robots named agent rules block acquisition without fetching disallowed source (111.4852ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (60.7289ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (135.9646ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (65.6956ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (2.5137ms)

```


## Final focused verification

Command: node --test tests/hardware*.test.* *> work/hardware-final-green.txt

```text
✔ game-safe admission rejects measured file lower bounds that exceed available memory and unknown runtime estimates (3.9893ms)
✔ readonly Windows probe matches active driver memory, preserves conflicts as unknown and does not infer running models (4.2203ms)
✔ hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification (4.1478ms)
✔ explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification (0.6215ms)
✔ GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory (0.4239ms)
✔ unknown free memory and invalid settings cannot silently authorize a GPU load (1.0376ms)
✔ one physical GPU serializes different models and connections (67.7403ms)
✔ pending cancellation prevents work and active cancellation holds the GPU until the worker settles (30.3737ms)
✔ timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently (29.5199ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 822.9526

```
