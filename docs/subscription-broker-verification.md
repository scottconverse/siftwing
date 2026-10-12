# Subscription CLI broker integration verification

The shared broker now accepts distinct `claude-cli`, `codex-cli` and `gemini-cli` connections. Claude has a bounded generation adapter with mandatory native tool-roster qualification. Codex and Gemini remain explicit unsupported generation gates. This slice ran only owned Node executable fixtures and hosted HTTP fixtures. No installed Claude/Codex/Gemini inference, login, auth probe, model load, OCR, download or paid call occurred.

## Reuse and scope

Read the existing broker, shared operation schemas, subscription adapter/worker and their source origins before editing. Reused the current broker's actual SQLite modelConnection/modelRoute/modelInvocation lifecycle, immutable routes, shared inference coordinator, deadline/caller/close cancellation and durable error receipts. The broker continues using the existing Wigolo-derived text contracts and Wagalo bounded-response reader. CLI work calls the existing Wagalo-derived bounded subprocess worker; it does not introduce a parallel job store or shell framework. Exact upstream commits, source hashes and adaptation details remain in `packages/broker/source-origins.json` and `packages/subscriptions/source-origins.json`. New glue registers CLI families, creates an isolated per-invocation work directory, selects the explicit adapter and merges its runtime envelope into the existing invocation receipt. No dependency was added.

Owned changes are `packages/broker/index.ts`, `tests/subscription-broker.test.mjs`, subscription source origins and this report. Parent owns public HTTP/MCP/CLI schemas and their transport verification.

## Connection and route contract

CLI registration requires `{family,label,executablePath,queueResourceId?}` with an absolute executable path. It rejects HTTP endpoint, secretRef and GPU identity fields. Registration does not discover executables, execute a CLI, inspect sign-in or infer authentication. Inventory reports file-only readiness with `models: []`, unavailable catalog coverage, manual exact-model selection, unknown billing and unverified auth/generation. Executable presence alone does not qualify a working provider.

Claude routes use a manually selected exact model ID, retain it unchanged and label its source `operator-selection`. Rolling aliases are rejected. Routes record unknown instance/context and `actualModelVerified:false`; runtime qualification is required on every invocation. Optional effort is rejected unless a trusted factory qualification map names that exact model/value. Codex/Gemini route creation rejects `TOOLS_NOT_PROVEN_DISABLED`; missing executables reject `EXECUTABLE_NOT_FOUND`. Local residency, load and unload operations reject `RESIDENCY_NOT_APPLICABLE` before worker execution.

Trusted factory-only seams are `subscriptionWorker(request)` and `subscriptionQualifiedEfforts: {[exactModelId]: string[]}`. They are not public operation arguments. The default worker executes the explicitly registered binary directly with the production no-tools argv. Fixtures inject a real bounded Node subprocess by prepending an owned fake script; they do not mock cancellation settlement.

## Invocation receipts and limits

Claude generation uses the existing durable invocation lifecycle and logical `subscription:` queue lane, with local GPU hardware proof absent. The executable runs locally while provider inference is outside the local model-server hardware path; no physical provider GPU claim is made. The frozen executable path and queue identity are rechecked before dispatch. Runtime reported model/usage are preserved; missing native model, actual effort, context, instance, authentication and billing remain unknown. Prompt content and raw native events/stderr are not retained in receipts.

Every success requires native init `tools: []` and a valid successful text result. Tool-roster failure produces a durable FAILED receipt. Deadline and cancellation persist TIMED-OUT/ABORTED only after physical worker and owned descendant termination. Broker close aborts active work and waits; cancelled queue items never spawn. Temporary invocation directories are removed after settlement.

`maxTokens` is retained as `receipt.limits.maxTokens = {requested,providerEnforced:false}`. This CLI slice has no verified native token-ceiling flag. The separate 1 MiB output byte cap and requested deadline are enforced physically; neither is represented as a token bound. No API fallback, automatic discovery, loading or provider substitution exists.

## Exact verification

Commands ran on Windows with Node 24.21.0. Explicit owned Windows child-tree tests required an unsandboxed process execution; no real provider binary was invoked.

| Phase | Command | Result | Full log |
|---|---|---|---|
| Baseline | `node --test tests/broker-hosted-integration.test.mjs` | 12 tests; pass 12, fail 0, cancelled 0, skipped 0, todo 0; 565.2837 ms | `work/subscription-broker-baseline.txt` |
| Behavioral RED before broker edits | `node --test tests/subscription-broker.test.mjs` | 8 tests; pass 0, fail 8, cancelled 0, skipped 0, todo 0; 564.4326 ms | `work/subscription-broker-red.txt` |
| Initial GREEN | same subscription command | 8 tests; pass 8, fail 0, cancelled 0, skipped 0, todo 0; 4433.1517 ms | `work/subscription-broker-green-attempt.txt` |
| Added falsification attempt | `node --test tests/subscription-broker.test.mjs tests/broker-hosted-integration.test.mjs` | 22 tests; pass 21, fail 1, cancelled 0, skipped 0, todo 0; 5496.1881 ms | `work/subscription-broker-final-green.txt` |
| Final confirmed GREEN | same two explicit files | 22 tests; pass 22, fail 0, cancelled 0, skipped 0, todo 0; 5921.3835 ms | `work/subscription-broker-final-confirmed-green.txt` |

All eight original RED failures were meaningful registration assertions: `AssertionError [ERR_ASSERTION]: Explicit subscription family registers without HTTP endpoint`, actual undefined, expected true. Modules imported and the pre-existing broker baseline passed. Complete individual traces are retained in the RED log.

The added falsification attempt failed because the test expected `ROUTE_CONNECTION_CHANGED`, while the existing shared broker correctly emitted `ROUTE_CHANGED`. The test was corrected to the established contract without changing production behavior. Exact assertion was actual `'ROUTE_CHANGED'`, expected `'ROUTE_CONNECTION_CHANGED'`; the full trace is retained. Final stdout/stderr contained no warnings.

Final checks cover distinct registration/readiness, invalid fields, exact immutable routes, unsupported effort/CLI gates, residency rejection, real subprocess native envelope, SQLite reopen, secret-safe tool failure, timeout/caller/close descendant termination, pending queue cancellation and changed executable rejection. The 12 hosted regression fixtures remained green. Public transport integration and broader suites are parent-owned and are not claimed by these results.

## Remaining qualification gaps

Production Claude execution is fixture-qualified only. Real sign-in, managed configuration/tool isolation and native stream behavior have not been tested in this slice. Executable versions/fingerprints are not pinned by route registration; replacing a binary at the same path is not detected. Managed authentication helpers may affect billing; no subscription billing guarantee is claimed. Parent/host crash orphan containment remains outside this worker guarantee. POSIX process-group behavior is source-backed and untested here. No Codex/Gemini generation adapter or public CLI model picker is completed by this change.
