# Python SDK verification

## Outcome and scope

Delivered a synchronous stdlib Python package under sdks/python, package siftwing version0.1.0.dev2 (PEP440 form of server0.1.0-dev.2), AGPL-3.0-only. Generic Client.call invokes every currently advertised shared operation; stable Python helpers map search/fetch/extract/research, shared run status/list/cancel, research pause/resume/result/export, named collections and evidence passage/search. Client.list_tools reads the live authoritative catalog rather than duplicating a stale static manifest. New model/document operations remain callable generically without advertising unimplemented convenience methods.

Actual Wigolo _client.py and _errors.py were read first and adapted: urllib Request/header/request/error/context-manager flow, loopback proxy bypass, optional parameter stripping and HTTP status/Retry-After hierarchy. Upstream daemon-autospawn and Wigolo manifest semantics were removed. Siftwing envelope/helper mappings and bounded/no-redirect/file-secret policy are new glue. Exact pinned upstream commit and source/target hashes are in sdks/python/source-origins.json. No Wagalo/Crawlee Python client was invented; they continue serving the shared platform behind HTTP.

Files read before implementation: upstream Wigolo sdks/python/src/wigolo/_client.py, _errors.py, pyproject.toml; current apps/server.mjs and operations.mjs; tests/research-transports.test.mjs and transports.test.mjs; root package.json/license/gitignore. Full coder-tdd-qa skill read. Existing dirty work preserved; this slice edits only assigned SDK/tests/verification docs. No commit/push performed.

## Behavioral evidence and boundaries

Tests execute Python subprocesses against real Node loopback HTTP services. Evidence import/page/full-text search/collection creation/export uses actual shared evidence storage. Research create/status/result/export uses actual durable research service and shared platform run, while discovery search is an explicit abortable fixture. Cancel forwards into that fixture and durable status becomes ABORTED. The discovery fixture is not live web research evidence. Convenience mapping test verifies seventeen dispatched helper contracts. No daemon auto-start, duplicate job store, OCR, model load, downloads or background worker introduced.

Safety/falsification: ambient broken proxies cannot intercept loopback auth; redirect target receives zero requests; token-bearing invalid response text never appears in exception messages; oversized response, non-JSON, deeply nested JSON, nonfinite JSON, wrong service envelope, embedded URL credentials, remote bearer-over-HTTP, invalid timeout/cap/token controls, path-injection operation names and NaN input are rejected. HTTP429 retains status/code/Retry-After without raw body reflection. Per-socket timeout becomes a typed transport error. Default socket timeout60seconds is connect/read inactivity, not total wall-clock; slow-dribble peer can exceed wall-clock timeout. Server-side research deadline separately bounds work. Client close does not cancel jobs; explicit cancel does.

Request body capped1MiB; response capped8MiB default/configurable<=64MiB. Redirects always refused. Remote authenticated origins requireHTTPS. Token precedence explicittoken > explicittoken_file > environmentSIFTWING_TOKEN > environmentSIFTWING_TOKEN_FILE. File content read bounded4097characters, token max4096, no logs or raw cause/server-body interpolation. OS file ACL ownership belongs to operator/server; SDK does not modify permissions.

Security checklist: trust-boundary URL/operation/input/size/time validated; auth sent through existing server bearer API and tested; credentials absent from committed SDK/log messages; only JSON deserialization (no eval/pickle/unsafe rendering); stdlib runtime dependencies only, existing pinned setuptools84.0.0 used for build. No new server endpoints or permissions. No UI changes. Performance: synchronous one request per call, no retries/cache, bounded reads. Linux/macOS and Python3.10 minimum not executed here; observed Python3.13.5 Windows. HTTPS remote/proxy integration not executed, policy tested locally.

## Baseline and TDD

Before touching SDK code: node --test tests/research-transports.test.mjs *> work/python-sdk-baseline.txt. Ordinary sandbox loopback attempts hit EACCES, fully recorded below. Approved native retry used same command to work/python-sdk-baseline-native.txt and was green6. These are technical execution-path differences, not inherited product failures.

Meaningful RED steps use minimal placeholder returns: authenticated call expected data but received null; unsafe redirect unexpectedly succeeded; helper expected exact routed result but received None (corrected test before validRED); parser accepted nonfiniteJSON. GREEN implemented actual adapted transport/helper/parser logic. An initial helper assertion tried subscripting None and produced a TypeError; it was corrected to direct equality before the recorded valid assertionRED. That invalid attempt is not counted as TDD proof. Falsification/regression cases added after initial transport are explicitly supplemental and not claimed standalone RED cycles.

Exact command for transportRED: node --test --test-name-pattern='unwraps tool data' tests/python-sdk.test.mjs *> work/python-sdk-red.txt
Exact command for safetyRED: node --test --test-name-pattern='refuses redirects' tests/python-sdk.test.mjs *> work/python-sdk-security-red.txt
Exact command for helperRED: node --test --test-name-pattern='convenience helpers' tests/python-sdk.test.mjs *> work/python-sdk-helpers-red.txt
Exact command for parserRED: node --test --test-name-pattern='malformed nested' tests/python-sdk.test.mjs *> work/python-sdk-json-red.txt
Final affected-package+adjacent run: node --test tests/python-sdk.test.mjs tests/research-transports.test.mjs *> work/python-sdk-final-green.txt
Wheel final command: python -m pip wheel --no-build-isolation --no-deps --wheel-dir work/python-sdk-wheels sdks/python *> work/python-sdk-final-build.txt
Wheel inspected/imported directly from its zip without installation, asserted version/AGPL metadata/noRequires-Dist. WheelSHA2566127c2fa7223d181e89500fb0ff06f1a25de17cc4a0de687b9aa5921119ad634. No pip package/dependency installed. Initial build repeated only after parser changes to verify final artifact.
## python-sdk-baseline

```text
✖ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (85.5759ms)
✖ HTTP research controls share durable runs and return honest partial packets (70.5753ms)
✖ real MCP exposes discovery/research and sends invalid inputs as tool errors (67.9429ms)
✖ named collections retain searchable evidence and export it offline across the same HTTP contract (55.7696ms)
✖ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (63.746ms)
✖ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (92.5147ms)
ℹ tests 6
ℹ suites 0
ℹ pass 0
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3056.7257

✖ failing tests:

test at tests\research-transports.test.mjs:46:1
✖ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (85.5759ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:55644
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 55644
    }
  }

test at tests\research-transports.test.mjs:57:1
✖ HTTP research controls share durable runs and return honest partial packets (70.5753ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:55646
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 55646
    }
  }

test at tests\research-transports.test.mjs:70:1
✖ real MCP exposes discovery/research and sends invalid inputs as tool errors (67.9429ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:55648
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 55648
    }
  }

test at tests\research-transports.test.mjs:81:1
✖ named collections retain searchable evidence and export it offline across the same HTTP contract (55.7696ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:55650
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 55650
    }
  }

test at tests\research-transports.test.mjs:94:1
✖ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (63.746ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:55652
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 55652
    }
  }

test at tests\research-transports.test.mjs:110:1
✖ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (92.5147ms)
  [TypeError: fetch failed] {
    [cause]: Error: connect EACCES 127.0.0.1:55655
        at TCPConnectWrap.afterConnect [as oncomplete] (node:net:2021:16) {
      errno: -4092,
      code: 'EACCES',
      syscall: 'connect',
      address: '127.0.0.1',
      port: 55655
    }
  }

```

## python-sdk-baseline-native

```text
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (124.1906ms)
✔ HTTP research controls share durable runs and return honest partial packets (88.1655ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (127.5559ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (82.6166ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (105.5398ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (207.236ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2385.6139

```

## python-sdk-red

```text
✖ Python SDK unwraps tool data and sends the actual authenticated Siftwing protocol (341.9283ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1082.9113

✖ failing tests:

test at tests\python-sdk.test.mjs:21:1
✖ Python SDK unwraps tool data and sends the actual authenticated Siftwing protocol (341.9283ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
  + null
  - {
  -   coverage: {
  -     returned: 1
  -   },
  -   snapshotId: 'fixture-search'
  - }
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/python-sdk.test.mjs:25:52)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: null,
    expected: { snapshotId: 'fixture-search', coverage: { returned: 1 } },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

```

## python-sdk-security-red

```text
✖ Python SDK refuses redirects, oversized/non-JSON responses and invalid endpoint credentials without exposing tokens (160.0857ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 717.4744

✖ failing tests:

test at tests\python-sdk.test.mjs:27:1
✖ Python SDK refuses redirects, oversized/non-JSON responses and invalid endpoint credentials without exposing tokens (160.0857ms)
  AssertionError [ERR_ASSERTION]: Traceback (most recent call last):
    File "<string>", line 3, in <module>
      try: c.call(name); raise AssertionError('unsafe success '+name)
                         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  AssertionError: unsafe success redirect
  
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/python-sdk.test.mjs:31:75)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## python-sdk-helpers-red

```text
✖ Python convenience helpers map stable Python parameters to the shared tool contract (575.8856ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1274.9146

✖ failing tests:

test at tests\python-sdk.test.mjs:40:1
✖ Python convenience helpers map stable Python parameters to the shared tool contract (575.8856ms)
  AssertionError [ERR_ASSERTION]: Traceback (most recent call last):
    File "<string>", line 2, in <module>
      assert c.search('fixture',max_results=2)=={'name':'web_search','args':{'query':'fixture','maxResults':2}}
             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  AssertionError
  
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/python-sdk.test.mjs:43:77)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## python-sdk-json-red

```text
✖ Python SDK rejects malformed nested/nonfinite JSON and incorrect service envelopes without raw-body reflection (446.4834ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1082.9635

✖ failing tests:

test at tests\python-sdk.test.mjs:52:1
✖ Python SDK rejects malformed nested/nonfinite JSON and incorrect service envelopes without raw-body reflection (446.4834ms)
  AssertionError [ERR_ASSERTION]: Traceback (most recent call last):
    File "<string>", line 3, in <module>
      try: c.call(name); raise AssertionError('invalid protocol accepted '+name)
                         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  AssertionError: invalid protocol accepted nonfinite
  
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/python-sdk.test.mjs:55:75)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## python-sdk-green

```text
✔ Python SDK unwraps tool data and sends the actual authenticated Siftwing protocol (584.4357ms)
✔ Python SDK refuses redirects, oversized/non-JSON responses and invalid endpoint credentials without exposing tokens (473.0713ms)
✔ Python SDK uses token file references and real shared retained evidence/collections through HTTP (871.9234ms)
✔ Python convenience helpers map stable Python parameters to the shared tool contract (601.5956ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3307.904

```

## python-sdk-final-green

```text
✔ Python SDK unwraps tool data and sends the actual authenticated Siftwing protocol (814.6954ms)
✔ Python SDK refuses redirects, oversized/non-JSON responses and invalid endpoint credentials without exposing tokens (734.5433ms)
✔ Python SDK uses token file references and real shared retained evidence/collections through HTTP (1302.9316ms)
✔ Python research creation/status/cancel uses the real durable shared run service and aborts fixture discovery work (671.1936ms)
✔ Python SDK translates socket timeout and HTTP errors with bounded metadata, and rejects invalid local parameters (614.1624ms)
✔ Python SDK rejects malformed nested/nonfinite JSON and incorrect service envelopes without raw-body reflection (644.8135ms)
✔ Python convenience helpers map stable Python parameters to the shared tool contract (566.4153ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (154.6235ms)
✔ HTTP research controls share durable runs and return honest partial packets (102.4071ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (134.7498ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (105.8401ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (110.2886ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (255.734ms)
ℹ tests 13
ℹ suites 0
ℹ pass 13
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 6134.8948

```

## python-sdk-build

```text
Processing .\sdks\python
  Preparing metadata (pyproject.toml): started
  Preparing metadata (pyproject.toml): finished with status 'done'
Building wheels for collected packages: siftwing
  Building wheel for siftwing (pyproject.toml): started
  Building wheel for siftwing (pyproject.toml): finished with status 'done'
  Created wheel for siftwing: filename=siftwing-0.1.0.dev2-py3-none-any.whl size=20584 sha256=4a59e939d015edaae70e3bdaaa1d7dd4c93c7f7a89047d3abc216ba8ff0275f5
  Stored in directory: C:\Users\scott\AppData\Local\Temp\pip-ephem-wheel-cache-pnds7mdy\wheels\d6\b7\9c\8c651a95da2039d2e26524d0f084b85dfbb9ac408ffe4ff731
Successfully built siftwing

```

## python-sdk-final-build

```text
Processing .\sdks\python
  Preparing metadata (pyproject.toml): started
  Preparing metadata (pyproject.toml): finished with status 'done'
Building wheels for collected packages: siftwing
  Building wheel for siftwing (pyproject.toml): started
  Building wheel for siftwing (pyproject.toml): finished with status 'done'
  Created wheel for siftwing: filename=siftwing-0.1.0.dev2-py3-none-any.whl size=20623 sha256=6127c2fa7223d181e89500fb0ff06f1a25de17cc4a0de687b9aa5921119ad634
  Stored in directory: C:\Users\scott\AppData\Local\Temp\pip-ephem-wheel-cache-e4ikex6c\wheels\d6\b7\9c\8c651a95da2039d2e26524d0f084b85dfbb9ac408ffe4ff731
Successfully built siftwing

```

## python-sdk-wheel-import

```text
Wheel import verified: 0.1.0.dev2 AGPL-3.0-only, no runtime dependencies

```


Exact wheel-import command (stdout captured in work/python-sdk-wheel-import.txt):
```powershell
python -c "import glob,zipfile,sys,email; path=glob.glob('work/python-sdk-wheels/*.whl')[0]; archive=zipfile.ZipFile(path); metadata=email.message_from_bytes(archive.read('siftwing-0.1.0.dev2.dist-info/METADATA')); assert metadata['Version']=='0.1.0.dev2'; assert not metadata.get_all('Requires-Dist'); assert metadata['License-Expression']=='AGPL-3.0-only'; sys.path.insert(0,path); import siftwing; assert siftwing.__version__=='0.1.0.dev2'; print('Wheel import verified:',siftwing.__version__,'AGPL-3.0-only, no runtime dependencies')" *> work/python-sdk-wheel-import.txt
```
