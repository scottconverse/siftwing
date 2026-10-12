# Required CLI hardware profile override

The CLI now supports `doctor --profile generic`, `doctor --profile=strix-halo-128` and the same flag on canonical `hardware_doctor`. Optional JSON may precede or follow the flag; existing per-setting overrides remain intact. Conflicting JSON/flag profiles, duplicate/missing/unknown profiles, unsupported commands, unknown flags and extra JSON arguments fail before dispatch.

The shared doctor schema remains the allowed-profile source. The CLI sends the selected policy to existing authenticated operations; existing resolveHardwareProfile preserves detected/effective distinctions and admission limits. This is an invocation-scoped diagnostic override. No persisted setting, hardware telemetry, driver/GPU setting, model residency or defaults are changed. The flag does not enable model loads or claim a verified GPU execution path.

Examples:

```powershell
siftwing doctor --profile generic
siftwing doctor '{"hardwareOverrides":{"contextTokens":8192,"cpuOcrWorkers":2}}' --profile nvidia-16gb
siftwing hardware_doctor --profile=generic
```

Files read before changes: apps/cli.mjs, apps/operations.mjs shared schemas/dispatch, server hardwareDoctor wiring, hardware profiles, broker preflight, diagnostics, existing CLI tests, spec section 6, and upstream Wigolo CLI index/flag-bridge. The existing Wigolo-derived CLI contract and schema-driven enum principle are reused; no upstream flag framework or new dependency is added. New glue only maps the required flag into existing overrides. The prior dirty CLI state was preserved; no commit or push occurred.

The focused test runs a real CLI child and owned loopback HTTP peer, dispatching through existing executeOperation and resolveHardwareProfile with explicit fixture telemetry. It verifies detected Strix remains distinct from effective NVIDIA/generic, per-setting overrides survive and invalid flags send no request. This is CLI transport/policy proof, not actual hardware observation or Box B evidence. Existing authenticated CLI/serve/MCP fixtures also passed; their owned processes/services settled. No model/OCR/provider/external network operation ran.

Remaining original requirement gaps: siftwing.toml hardware/per-setting persistence is not wired here; broker load preflight resolves observed defaults independently; server document worker count remains explicitly capped at 1. This flag only covers the required CLI diagnostic profile override, not full application-wide profile configuration or original two-machine acceptance. No global config was changed.

Security: flag values derive from shared enums; JSON override objects use existing server validation; authenticated loopback CLI route is unchanged; no secret values are added or logged; no eval/rendering/new dependencies. The isolated test token is owned fixture data. Falsification covered missing/unknown/duplicate flags, conflicting JSON profile, extra positional JSON, unknown options and profile use on search; none dispatched. Actual GPU path, persistent config and broker behavior were intentionally not claimed.

## Baseline

Command: `node --test tests/cli-commands.test.mjs`

```text
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4353.2434
```

No baseline warnings/errors. Branch/source state remains the shared unpublished draft; no commit was created.

## RED

Command: `node --test tests/cli-hardware-profile.test.mjs 2>&1 | Tee-Object work/hardware-cli-profile-RED.txt`

```text
✖ CLI --profile reaches shared doctor policy without changing detected hardware or dropping per-setting overrides (210.2729ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 429.149

✖ failing tests:

test at tests\cli-hardware-profile.test.mjs:3:1
✖ CLI --profile reaches shared doctor policy without changing detected hardware or dropping per-setting overrides (210.2729ms)
  AssertionError [ERR_ASSERTION]: No number after minus sign in JSON at position 1 (line 1 column 2)
  
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/cli-hardware-profile.test.mjs:6:146)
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

## GREEN

Command: `node --test tests/cli-hardware-profile.test.mjs tests/cli-commands.test.mjs 2>&1 | Tee-Object work/hardware-cli-profile-GREEN.txt`

```text
✔ version is local and help advertises every required product CLI verb (391.0843ms)
✔ serve starts the owned authenticated service and mcp uses that same live service (1112.6647ms)
✔ product CLI verbs dispatch exact JSON to existing authenticated operations (2908.3286ms)
✔ CLI --profile reaches shared doctor policy without changing detected hardware or dropping per-setting overrides (1886.7444ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4722.4254
```

No aggregate suite was run. The requested narrow CLI capability is implemented; broader original hardware configuration obligations remain open.
