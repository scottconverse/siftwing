# Readonly diagnostics verification

`createDiagnostics({platform}).run({hardwareOverrides?, timeoutMs?}, {signal?})` combines Node runtime, hardware policy receipt, document catalog verification flags, discovery roster with dated retained research search receipts, and registered model connections. It returns component states and overall degraded whenever verification is incomplete. Parent owns shared-operation/CLI wiring; no apps files were edited in this slice.

Hardware calls only the attached hardwareDoctor with explicit overrides and a cooperative signal; keeps detected/effective profile separate and preserves false GPU route verification. Documents use catalog only: existing Python/artifacts paths cannot prove dependencies, model artifacts or successful execution. Stronger engines remain candidates with opt-in/license conditions, attempted false and availability not_probed. Connections are configuration-only with readiness not_probed; labels, endpoints, secret-reference names and credentials are omitted. No inventory, search, generation, model load/unload, document process or OCR operation is invoked.

Engine roster is configuration, never healthy. Latest dated outcomes per current supported engine are selected from retained research run searchReceipts, including cached flag, recorded cache age and current receipt age. Errors/timeouts/blocks/empty success remain distinct historical outcomes; current health is unknown. Future/invalid receipt dates are ignored. Raw upstream messages/stack traces are not returned. Discovery presently has no diagnostics/latest-snapshot accessor: direct standalone search snapshots outside retained research runs are not inspected, and absent historical records remain null. Historical outcomes do not prove present provider availability.

Default caller wait budget is 2000 ms, accepted range 1–10000 ms. Pre-cancel dispatches no component hooks; active cancellation/timeouts stop waiting and forward hardware signal. A noncooperative asynchronous hook may continue; report explicitly marks probeMayContinue and never claims physical termination. Synchronous hooks cannot be preempted and are labeled accordingly. Installed component hooks are expected read-only; this aggregator does not sandbox arbitrary injected implementations. Runtime compatibility is observed from actual Node major (minimum24); no subprocess or service reachability probe is dispatched.

Source-first assessment read complete Wagalo diagnostics.ts, Wigolo engine-health.ts and health.ts, existing discovery service, document service, research receipt persistence, hardware profile resolver and platform store access. Actual Wagalo node/platform fields and provider catalog-map/telemetry distinction were adapted. Wigolo registry-only assessment informed the scope but no block was copied; network health/doctor and raw breaker errors were unsuitable for this readonly safe aggregate. Exact hashes/commits/licenses and adaptation versus inspection are in packages/diagnostics/source-origins.json. No new dependency or global configuration was needed. Existing AGPL source licensing applies; final license is parent-owned.

Coder TDD QA skill applied. Before new code the adjacent evidence-console baseline passed1. First inert stub caused one assertion failure and several missing-field TypeErrors; this was NOT accepted as meaningful RED. Stub shape and assertion corrected, then all six behavioral assertions failed with AssertionError. GREEN passed6. Two supplemental adversarial tests (active cancellation, malformed catalog/partial survival) were green first time, not separate RED claims. Final targeted diagnostics+hardware profile/scheduler gate passed15, failed0, skipped0; syntax check exit0 with no output. No live providers/hardware probes/credentials/model actions/OCR, commit or push occurred. Fixture statuses are not current local-machine verification.

Commands (exact):

- Baseline: `node --test tests/console-evidence.test.mjs *> ../outputs/Siftwing-diagnostics-baseline.txt`
- Initial invalid RED: `node --test tests/diagnostics.test.mjs *> ../outputs/Siftwing-diagnostics-red.txt`
- Assertion RED: `node --test tests/diagnostics.test.mjs *> ../outputs/Siftwing-diagnostics-assertion-red.txt`
- First GREEN: `node --test tests/diagnostics.test.mjs *> ../outputs/Siftwing-diagnostics-green.txt`
- Final: `node --test tests/diagnostics.test.mjs tests/hardware-profiles.test.mjs tests/hardware-scheduler.test.mjs *> ../outputs/Siftwing-diagnostics-final.txt`
- Syntax: `node --check packages/diagnostics/index.mjs`

Security: inputs bounded by timeout/argument validation; hardware overrides validated by attached native resolver. New auth routes N/A (parent integration pending). No credential reads or logs; allowlisted result fields and canned failure messages. No rendering/eval/deserialization added; no dependency addition to audit. Unknown component data becomes safe errors. Blast radius is attached readonly catalog access; fixture hardware regression stayed green. Performance has no network or polling; synchronous retained-row enumeration remains dependent on platform data size and cannot be preempted. No independent pre-existing defect was changed.

## baseline

```text
✔ opening a matched retained source requests its original passage offset (4.9387ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 171.0726

```

## red

```text
✖ missing components degrade instead of claiming readiness (2.0406ms)
✖ paths and configured stronger engines do not prove executable document dependencies (0.2959ms)
✖ historical engine receipts show latest outcome and age without dispatch (1.8661ms)
✖ hardware override receipt preserved without claiming verified GPU route or leaking probe error (0.2994ms)
✖ registered connection roster is configuration only and omits credential values (0.2469ms)
✖ bounded readonly report marks uncooperative probe still possible and pre-cancel dispatches nothing (0.1832ms)
ℹ tests 6
ℹ suites 0
ℹ pass 0
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 240.0552

✖ failing tests:

test at tests\diagnostics.test.mjs:5:1
✖ missing components degrade instead of claiming readiness (2.0406ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  'ok' !== 'degraded'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:5:107)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'ok',
    expected: 'degraded',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\diagnostics.test.mjs:6:1
✖ paths and configured stronger engines do not prove executable document dependencies (0.2959ms)
  TypeError: Cannot read properties of undefined (reading 'status')
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:6:442)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at tests\diagnostics.test.mjs:7:1
✖ historical engine receipts show latest outcome and age without dispatch (1.8661ms)
  TypeError: Cannot read properties of undefined (reading 'entries')
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:7:567)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at tests\diagnostics.test.mjs:8:1
✖ hardware override receipt preserved without claiming verified GPU route or leaking probe error (0.2994ms)
  TypeError: Cannot read properties of undefined (reading 'profile')
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:8:413)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at tests\diagnostics.test.mjs:9:1
✖ registered connection roster is configuration only and omits credential values (0.2469ms)
  TypeError: Cannot read properties of undefined (reading 'entries')
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:9:362)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at tests\diagnostics.test.mjs:10:1
✖ bounded readonly report marks uncooperative probe still possible and pre-cancel dispatches nothing (0.1832ms)
  TypeError: Cannot read properties of undefined (reading 'status')
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:10:276)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

```

## assertion-red

```text
✖ missing components degrade instead of claiming readiness (1.376ms)
✖ paths and configured stronger engines do not prove executable document dependencies (1.175ms)
✖ historical engine receipts show latest outcome and age without dispatch (0.2771ms)
✖ hardware override receipt preserved without claiming verified GPU route or leaking probe error (0.676ms)
✖ registered connection roster is configuration only and omits credential values (0.2235ms)
✖ bounded readonly report marks uncooperative probe still possible and pre-cancel dispatches nothing (0.1323ms)
ℹ tests 6
ℹ suites 0
ℹ pass 0
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 145.5566

✖ failing tests:

test at tests\diagnostics.test.mjs:5:1
✖ missing components degrade instead of claiming readiness (1.376ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  'ok' !== 'degraded'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:5:107)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'ok',
    expected: 'degraded',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\diagnostics.test.mjs:6:1
✖ paths and configured stronger engines do not prove executable document dependencies (1.175ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  'ok' !== 'unverified'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:6:424)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'ok',
    expected: 'unverified',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\diagnostics.test.mjs:7:1
✖ historical engine receipts show latest outcome and age without dispatch (0.2771ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  'ok' !== 'blocked'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:7:551)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'ok',
    expected: 'blocked',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\diagnostics.test.mjs:8:1
✖ hardware override receipt preserved without claiming verified GPU route or leaking probe error (0.676ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
  + undefined
  - {
  -   profile: 'strix-halo-128'
  - }
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:8:398)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: { profile: 'strix-halo-128' },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at tests\diagnostics.test.mjs:9:1
✖ registered connection roster is configuration only and omits credential values (0.2235ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'ready'
  - 'not_probed'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:9:342)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'ready',
    expected: 'not_probed',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\diagnostics.test.mjs:10:1
✖ bounded readonly report marks uncooperative probe still possible and pre-cancel dispatches nothing (0.1323ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  'ok' !== 'timeout'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:10:259)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'ok',
    expected: 'timeout',
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## green

```text
✔ missing components degrade instead of claiming readiness (1.9937ms)
✔ paths and configured stronger engines do not prove executable document dependencies (1.479ms)
✔ historical engine receipts show latest outcome and age without dispatch (0.4985ms)
✔ hardware override receipt preserved without claiming verified GPU route or leaking probe error (1.0613ms)
✔ registered connection roster is configuration only and omits credential values (0.4301ms)
✔ bounded readonly report marks uncooperative probe still possible and pre-cancel dispatches nothing (28.7534ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 182.4352

```

## final

```text
✔ missing components degrade instead of claiming readiness (4.3972ms)
✔ paths and configured stronger engines do not prove executable document dependencies (0.515ms)
✔ historical engine receipts show latest outcome and age without dispatch (0.4136ms)
✔ hardware override receipt preserved without claiming verified GPU route or leaking probe error (0.8269ms)
✔ registered connection roster is configuration only and omits credential values (0.3194ms)
✔ bounded readonly report marks uncooperative probe still possible and pre-cancel dispatches nothing (27.8457ms)
✔ cancel active readonly probe returns safely while the actual hook remains uncooperative (0.4125ms)
✔ malformed catalog becomes safe component error without hiding another configured component (0.212ms)
✔ hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification (2.4228ms)
✔ explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification (0.3256ms)
✔ GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory (0.1961ms)
✔ unknown free memory and invalid settings cannot silently authorize a GPU load (0.7352ms)
✔ one physical GPU serializes different models and connections (56.1315ms)
✔ pending cancellation prevents work and active cancellation holds the GPU until the worker settles (31.2053ms)
✔ timeouts forward cancellation and retain receipts; explicit independent devices may run concurrently (30.2339ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 444.3489

```

## CLI subscription and Node engine compatibility — 2026-10-12

Read the broker's current connection schema and package.json before adapting diagnostics. The registered roster now faithfully reports claude-cli, codex-cli and gemini-cli with kind subscription-cli, while readiness stays not_probed. Only id, family, kind and readiness are exposed. Executable paths, endpoints, labels, secret references and credentials remain excluded; no executable, catalog/inventory, generation, hardware or OCR call runs in these fixtures.

Runtime support now reads the declared package.json engine range (>=24.21.0 <25) and reports supportedRuntimeRange. A bounded parser supports only this inclusive three-component minimum/exclusive major syntax; unknown syntax or malformed, oversized, unsafe numeric and prerelease versions fail closed. Node 24.20.0 is unsupported, 24.21.0 and later stable 24.x versions are supported, and 25.0.0 is unsupported. The parser is independently testable without mutating process.version or global environment. Source-origin target hashes were refreshed using canonical LF content; upstream raw hashes remain unchanged.

Command for both runs: `node --test tests/diagnostics.test.mjs`. Only lightweight fake component fixtures ran; this is configuration/runtime correctness, not actual subscription-provider readiness or inference verification.

### Behavioral RED (untruncated)

```text
✔ missing components degrade instead of claiming readiness (3.1422ms)
✔ paths and configured stronger engines do not prove executable document dependencies (0.3612ms)
✔ historical engine receipts show latest outcome and age without dispatch (0.3559ms)
✔ hardware override receipt preserved without claiming verified GPU route or leaking probe error (0.7104ms)
✔ registered connection roster is configuration only and omits credential values (0.2541ms)
✔ bounded readonly report marks uncooperative probe still possible and pre-cancel dispatches nothing (30.4504ms)
✔ cancel active readonly probe returns safely while the actual hook remains uncooperative (0.5009ms)
✔ malformed catalog becomes safe component error without hiding another configured component (0.2731ms)
✖ subscription CLI roster preserves registered families without executing or revealing configuration (1.0492ms)
✖ diagnostic runtime support obeys the pinned package minimum and upper major bound (0.4458ms)
ℹ tests 10
ℹ suites 0
ℹ pass 8
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 188.1804

✖ failing tests:

test at tests\diagnostics.test.mjs:17:1
✖ subscription CLI roster preserves registered families without executing or revealing configuration (1.0492ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    [
  +   'unknown',
  +   'unknown',
  +   'unknown'
  -   'claude-cli',
  -   'codex-cli',
  -   'gemini-cli'
    ]
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:17:493)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 'unknown', 'unknown', 'unknown' ],
    expected: [ 'claude-cli', 'codex-cli', 'gemini-cli' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at tests\diagnostics.test.mjs:19:1
✖ diagnostic runtime support obeys the pinned package minimum and upper major bound (0.4458ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'undefined'
  - 'function'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/diagnostics.test.mjs:19:107)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'undefined',
    expected: 'function',
    operator: 'strictEqual',
    diff: 'simple'
  }
```

### Focused GREEN (untruncated)

```text
✔ missing components degrade instead of claiming readiness (4.8522ms)
✔ paths and configured stronger engines do not prove executable document dependencies (0.681ms)
✔ historical engine receipts show latest outcome and age without dispatch (0.7476ms)
✔ hardware override receipt preserved without claiming verified GPU route or leaking probe error (1.2639ms)
✔ registered connection roster is configuration only and omits credential values (0.38ms)
✔ bounded readonly report marks uncooperative probe still possible and pre-cancel dispatches nothing (21.6243ms)
✔ cancel active readonly probe returns safely while the actual hook remains uncooperative (0.8345ms)
✔ malformed catalog becomes safe component error without hiding another configured component (0.4057ms)
✔ subscription CLI roster preserves registered families without executing or revealing configuration (0.5468ms)
✔ diagnostic runtime support obeys the pinned package minimum and upper major bound (0.404ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 244.5305
```

