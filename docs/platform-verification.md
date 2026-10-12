# Native Actor platform verification — 2026-10-11

Scope: packages/platform, tests/platform.test.mjs, fixtures/actors. Source read
before implementation: Crawlee Cloud Actor/run/schedule/webhook schemas,
webhook template, API polling scheduler and runner lifecycle. Imported vendor
code is attributed in packages/platform/source-origins.json. Fresh repository
had no existing platform code/tests; no pre-existing platform failures.

## Baseline

Exact command: `node --test`

```text
ℹ tests 0
ℹ suites 0
ℹ pass 0
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 76.7152
```

## RED: persistent registry absent

Exact command: `node --test tests/platform.test.mjs`

```text
✖ Actor registry is persistent across restart (15.7336ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 441.128

✖ failing tests:

test at tests\platform.test.mjs:8:1
✖ Actor registry is persistent across restart (15.7336ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'undefined'
  - 'function'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/platform.test.mjs:12:11)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'undefined',
    expected: 'function',
    operator: 'strictEqual',
    diff: 'simple'
  }
```

Following minimal registry implementation, exact same command:

```text
✔ Actor registry is persistent across restart (63.4021ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 585.5474
```

## RED: source revision pinning absent

Exact command: `node --test --test-name-pattern='source revision' tests/platform.test.mjs`

```text
✖ Actor run refuses changed source revision and task preserves saved input when overrides are undefined (24.7289ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 282.995

✖ failing tests:

test at tests\platform.test.mjs:21:1
✖ Actor run refuses changed source revision and task preserves saved input when overrides are undefined (24.7289ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /^[a-f0-9]{64}$/. Input:
  
  ''
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/platform.test.mjs:23:79)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: '',
    expected: /^[a-f0-9]{64}$/,
    operator: 'match',
    diff: 'simple'
  }
```

The test was renamed afterwards to describe only source pinning. Saved Task
input with undefined overrides is asserted by the persistent results test.

## Final native lifecycle gate

Exact command: `node --test tests/platform.test.mjs`.
Executed with normal Windows process permissions using approved tool escalation;
the restricted execution sandbox is unsuitable for process-tree kill verification.

```text
✔ Actor registry is persistent across restart (19.692ms)
✔ Actor run refuses changed source revision (15.0146ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (2823.8723ms)
✔ forced supervisor death stops Actor and restart marks interrupted run (4358.5416ms)
✔ abort and timeout stop real Actor work without late writes (5261.8589ms)
✔ schedule fires once and webhook outbox retries after restart (667.2047ms)
✔ real Apify Actor persists dataset, records and task after restart (627.454ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 13989.4751
```

Additional integration command: `node --test tests/integration.test.mjs`
after adding the shared completion hook (integration RED was captured by root).

```text
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (867.4387ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1224.4117
```

## What these checks establish

The first seven-test run established basic lifecycle behavior. The stronger
eight-test gate below supersedes that process-liveness evidence.
Webhook testing uses a real loopback receiver that returns 503, persists its
outbox across restart, then accepts the same stable delivery ID. The schedule
test invokes the poll twice during one due interval and finds one run.

TDD limitation: registry, initial run API, initial schedule API and source pinning
received assertion-level RED checks. Abort/timeout and the expanded forced-death
and real-receiver checks were added around the existing supervisor implementation;
they are execution/falsification evidence, not claimed as independently completed
test-first cycles. Integration RED/GREEN is owned by the root agent.

Known limits: single service per data directory; entrypoint hash does not pin
the dependency tree; trusted native execution has user permissions; output disk
quota is absent; complete container isolation/builds are later scope. Webhooks
are at least once, not exactly once. The simple fixture preserves UTF-8 acquired
bytes and is not a general extraction pipeline. No commits or push performed
by the platform subagent. Root owns public release gate, dependency audit,
secrets scan, broader suite and documentation.

## Strengthened process and scheduling gate

The tree Actor launches a real child, emits both PIDs and produces separate
parent/child heartbeat files. Tests wait for both files and confirm both PIDs
are alive before abort, timeout or forced supervisor termination. They then
poll OS process liveness and require both PIDs to disappear within ten seconds.
The forced-death test additionally checks that the child's heartbeat stops.
This supersedes merely checking absence of delayed dataset output.

The schedule defaults to explicit overlapPolicy skip. Disabling survives
restart and prevents dispatch. Overlapping intervals are skipped and recorded.
Schedule advancement and READY run creation commit atomically. A fault injected
after commit but before launch leaves READY work; reopening the service dispatches
that same queued identity rather than losing the due work.

Exact RED command: `node --test --test-name-pattern='schedule disables' tests/platform.test.mjs`

```text
✖ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (37.4416ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 282.6014

✖ failing tests:

test at tests\platform.test.mjs:68:1
✖ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (37.4416ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'skip'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/platform.test.mjs:71:9)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'skip',
    operator: 'strictEqual',
    diff: 'simple'
  }
```

Exact final command: `node --test tests/platform.test.mjs`, normal Windows process
permissions through approved tool escalation.

```text
✔ Actor registry is persistent across restart (24.4901ms)
✔ Actor run refuses changed source revision (19.9518ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (2904.9141ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (1569.8402ms)
✔ abort and timeout stop live Actor and its child without late writes (5750.8976ms)
✔ schedule fires once and webhook outbox retries after restart (903.0406ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (2028.5568ms)
✔ real Apify Actor persists dataset, records and task after restart (741.7931ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 14222.6469
```

## Native capability validation

Exact command: `node --test --test-name-pattern='unsupported runtime' tests/platform.test.mjs`
before narrowing the upstream schema to native supported options:

```text
✖ native Actor registration rejects unsupported runtime settings and secrets (52.4095ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 626.5496

✖ failing tests:

test at tests\platform.test.mjs:33:1
✖ native Actor registration rejects unsupported runtime settings and secrets (52.4095ms)
  AssertionError [ERR_ASSERTION]: Missing expected exception.
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/platform.test.mjs:36:101)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: /Unrecognized key/,
    operator: 'throws',
    diff: 'simple'
  }
```

The same exact command after the NativeActorSchema pick/extend strict adapter:

```text
✔ native Actor registration rejects unsupported runtime settings and secrets (59.3682ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 606.5687
```

Final full command: `node --test tests/platform.test.mjs`, with approved normal
Windows process execution:

```text
✔ Actor registry is persistent across restart (45.9181ms)
✔ Actor run refuses changed source revision (45.7722ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (37.3723ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (4015.2002ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (3235.8693ms)
✔ abort and timeout stop live Actor and its child without late writes (9492.297ms)
✔ schedule fires once and webhook outbox retries after restart (1828.8233ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (5020.4004ms)
✔ real Apify Actor persists dataset, records and task after restart (2012.9341ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 26298.4243
```
