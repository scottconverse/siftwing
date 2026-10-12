# Combined doctor transport integration

The same diagnostics component is callable as `doctor` through authenticated HTTP and CLI, and `siftwing_doctor` through MCP. Hardware override validation reuses the existing hardware operation schema. Diagnostics run no search, provider inventory, model inference or OCR. Component configuration and dated historical observations remain distinct from live readiness.

Read-only component baseline: 15 diagnostics/hardware tests passed, 0 failed/skipped, 444.3489 ms, as recorded in diagnostics-verification.md. Transport assertion RED:

```powershell
node --test tests/diagnostics-transports.test.mjs
```

Observed: 3 tests, 0 passed, 3 failed, 1001.3277 ms (`Siftwing-doctor-transports-red.txt`). There was no shared doctor operation/MCP catalog entry, and CLI doctor returned hardware alone.

Final command:

```powershell
node --test tests/diagnostics*.test.mjs tests/hardware*.test.mjs tests/model-transports.test.mjs
```

Observed (`Siftwing-doctor-transports-green.txt`):

```text
tests 25
pass 25
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 1614.5474
```

These checks use actual HTTP, a spawned CLI and the real MCP SDK against an owned temporary service, with fixture hardware. Invalid overrides, unauthorized requests and unknown arguments fail before hardware dispatch. The report preserves detected versus overridden policy, unverified document execution and unknown current engine health. No real hardware probe, external request, model or OCR was run.

The full doctor acceptance still requires qualified installed runtimes/assets, measured engine/dependency states, stronger OCR attempts and both-machine evidence. A timeout can bound waiting for an asynchronous probe but cannot prove termination of an uncooperative hook; the report identifies this explicitly.
