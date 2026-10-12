# Existing OAuth gateway integration

Read Scott's `Local-AI-OAuth-Gateway-Guide.md` in full, current broker/hosted response parser, shared MODEL schema and picker before editing. The guide describes an existing CLIProxyAPI gateway, not a request to install or modify another gateway. This slice registers an explicit OpenAI-compatible connection and reuses the existing authenticated bounded broker request plus actual Wigolo-derived OpenAI plain-text response parser. The one parser export wraps existing code; no new framework, dependency, adapter harness or OAuth implementation was added.

Files changed: `packages/broker/index.ts`, `packages/broker/hosted-adapters.ts`, `apps/operations.mjs`, `apps/model-console.js`, `apps/console.html`, `tests/broker-gateway.test.mjs`, `tests/model-console.test.mjs` and this report. Broker/parser source lineage remains `packages/broker/source-origins.json`; parser source is Wigolo `src/integrations/cloud/llm/text-adapters.ts` at `da59eee72ee5e6c6a79a290e9c0f6d3720588711`, hash `4b773f306fed209a2466cc2644b43a91b5eaa4b0880b1326968b1e56aa39347f`. Existing Wagalo bounded reader, broker SQLite receipts and shared coordinator remain reused. No commit/push, install/download, OAuth-directory read, gateway config/default mutation or service restart occurred.

## Concrete server recipe

The existing server resolver reads `process.env['SIFTWING_SECRET_' + secretRef]`. A trusted runner may read the guide's client-key file into `SIFTWING_SECRET_GATEWAY` without printing or persisting its contents. Do not put the client key in browser JavaScript, source, receipts or connection records. OAuth auth files remain gateway-owned and untouched.

Use shared HTTP tool bodies or the corresponding broker methods:

```json
{"family":"openai-compatible","endpoint":"http://127.0.0.1:8317/v1","label":"Local OAuth gateway","secretRef":"GATEWAY"}
```

Call `model_connection_create` with that body. The endpoint accepts its origin or `/v1` base URL and normalizes to the origin, so `/v1` is appended exactly once. Server-side key reference is required; GPU identity and executable fields are rejected. Registration does not contact the gateway.

Call `model_inventory` with `{connectionId}`; authenticated `/v1/models` returns selectable exact aliases. Then call `model_route_create` with `{connectionId,modelId:"codex-oauth-gpt-6.1-sol"}` (or an exact current catalog alias). It returns kind `gateway`, null instance/context, unknown effort and not-applicable operator-controlled residency. Call `model_generate` with `{routeId,prompt,maxTokens:128,timeoutMs:45000}` or `synthesis_create` with `{researchRunId,routeId,maxTokens:800,timeoutMs:45000}` for the actual retained-evidence workflow. No fallback or model-name substitution occurs.

Broker equivalents are `addConnection(args)`, `inventory(connection.id)`, `freezeRoute({connectionId,modelId})` and `generate({routeId,prompt,maxTokens,timeoutMs})`. Existing parent orchestration owns the actual gateway and synthesis execution; this child did not perform provider generation.

## Honest capabilities and limits

Catalog availability is not generation proof. Gateway catalog metadata does not become trusted upstream context, vision, thinking or effort capability; these stay null. The picker allows exact authenticated aliases, rejects effort overrides, displays upstream locality/billing unknown and never requires a fake local resident instance. Missing auth/catalog errors remain explicit. Local load/unload reject. Shared gateway scheduling is a logical queue and does not claim control of the gateway's upstream GPU or other clients.

Generation sends the selected alias unchanged to `/v1/chat/completions`, using `max_tokens`, one user message, nonstreaming text and no tool definitions/reasoning override. Existing response validation rejects tool output, partial responses, refusal and malformed/empty text. Requested alias and reported native model remain separate in durable receipts; differing names do not establish or conceal upstream identity. Hardware remains null and locality unknown. Gateway token enforcement and upstream billing/capabilities are not independently established by this interface.

## Focused evidence

One broker regression exercises shared schema, authenticated catalog, exact alias route, unknown upstream metadata, effort/load rejection, compatible request body and distinct reported identity. One necessary picker regression exercises the gateway selection and registration path. The pre-existing hosted and picker cases provide the narrow affected regression suite; no fixture matrix or broad suite was added.

The first broker test attempt had a test import typo (`dispatch` instead of existing `executeOperation`), corrected before implementation. It is not counted as behavioral RED. Full log is `work/gateway-red.txt`. The subsequent broker RED assertion was `Explicit OpenAI-compatible gateway registers through shared schema`, actual undefined, expected true. Picker RED was freeze disabled true versus expected false. All full failure traces, commands and summaries are appended below, with only PASS lines omitted.

Actual gateway catalog/provider/synthesis evidence is parent-owned and must be reported separately from these lightweight local regression fixtures. Rendered picker verification is parent-owned. Existing guide's historical provider results are not claimed as newly measured by this child.

## Security

Existing bearer-authenticated shared operations are reused. Gateway endpoint forbids embedded credentials/query/fragment and extra path; HTTP redirects are refused. Client key is resolved on the server only. Existing response byte cap/deadline/cancellation and strict plain-text parser remain active. DOM textContent renders receipts; no new unsafe HTML, shell interpolation or eval introduced. No dependency added. Local gateway access does not imply local upstream inference or verified subscription billing.

Static command `git diff --check -- apps/model-console.js apps/console.html apps/operations.mjs packages/broker/index.ts packages/broker/hosted-adapters.ts tests/model-console.test.mjs tests/broker-gateway.test.mjs` exited 0 with no whitespace errors. Its complete warnings were:

```text
warning: in the working copy of 'apps/operations.mjs', CRLF will be replaced by LF the next time Git touches it
warning: in the working copy of 'packages/broker/index.ts', CRLF will be replaced by LF the next time Git touches it
```

The bounded Python text-edit helper exited 0 and emitted `Failed to find real location of C:\Program Files\Python313\python.exe`; edits and subsequent tests completed. This tooling diagnostic is separate from test evidence. Final test output had no warnings.


### Baseline

Command: node --test tests/broker-hosted-integration.test.mjs tests/model-console.test.mjs

Full log: work/gateway-baseline.txt

ℹ tests 31
ℹ suites 0
ℹ pass 31
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 386.5717


### Initial import error (invalid RED)

Command: node --test tests/broker-gateway.test.mjs

Full log: work/gateway-red.txt

file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-gateway.test.mjs:8
import {dispatch} from '../apps/operations.mjs';
        ^^^^^^^^
SyntaxError: The requested module '../apps/operations.mjs' does not provide an export named 'dispatch'
    at #asyncInstantiate (node:internal/modules/esm/module_job:455:21)
    at async ModuleJob.run (node:internal/modules/esm/module_job:553:5)
    at async node:internal/modules/esm/loader:647:26
    at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)

Node.js v24.21.0
✖ tests\broker-gateway.test.mjs (190.2121ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 195.794

✖ failing tests:

test at tests\broker-gateway.test.mjs:1:1
✖ tests\broker-gateway.test.mjs (190.2121ms)
  'test failed'


### Behavioral broker RED

Command: node --test tests/broker-gateway.test.mjs

Full log: work/gateway-behavioral-red.txt

✖ explicit authenticated gateway preserves exact catalog alias and reported identity with unknown upstream capabilities (16.8035ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 438.6357

✖ failing tests:

test at tests\broker-gateway.test.mjs:9:1
✖ explicit authenticated gateway preserves exact catalog alias and reported identity with unknown upstream capabilities (16.8035ms)
  AssertionError [ERR_ASSERTION]: Explicit OpenAI-compatible gateway registers through shared schema
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-gateway.test.mjs:14:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }


### Initial broker GREEN

Command: node --test tests/broker-gateway.test.mjs tests/broker-hosted-integration.test.mjs tests/model-console.test.mjs

Full log: work/gateway-green.txt

ℹ tests 32
ℹ suites 0
ℹ pass 32
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 558.9441


### Picker RED

Command: node --test tests/model-console.test.mjs

Full log: work/gateway-picker-red.txt

✖ gateway picker freezes authenticated exact alias while reasoning locality and billing remain unknown (1.4773ms)
ℹ tests 20
ℹ suites 0
ℹ pass 19
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 127.3486

✖ failing tests:

test at tests\model-console.test.mjs:59:1
✖ gateway picker freezes authenticated exact alias while reasoning locality and billing remain unknown (1.4773ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:60:355)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }


### Final affected GREEN

Command: node --test tests/broker-gateway.test.mjs tests/broker-hosted-integration.test.mjs tests/model-console.test.mjs

Full log: work/gateway-final-green.txt

ℹ tests 33
ℹ suites 0
ℹ pass 33
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 463.7213
