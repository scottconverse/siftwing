# Model console verification

## Delivered behavior

One Models section added to apps/console.html and new apps/model-console.js. It reuses the actual console.js authenticated call/action functions and research-console DOM/textContent patterns, over the already integrated shared broker. No framework/dependency, separate job/model store, provider setting discovery, implicit connection, provider default change, fallback, automatic model load/unload/swap or polling introduced. Parent owns static script serving and shared operation implementations.

Model connection registration accepts explicit family lmstudio/ollama, origin, label and optional environment secret-reference name. No token-value input or secret logging. Registration lists only saved connections; inventory is a separate explicit button. Downloaded model selection shows text generation supported/unsupported/unknown. Exact resident instance ID and actual context are shown. Unknown context, explicit loaded=false, unavailable instances or generation capability other than true cannot freeze. Reasoning control uses only exact native string/boolean values; booleanfalse stays boolean, and provider-default sends no effort override. Model names are never used to infer capabilities.

Freeze uses model_route_create with exact connection/model/instance and preflight-only residency. Current frozen route and retained historical route IDs are inspectable. Every picker/inventory/connection change disables generation until an explicit new freeze. A late freeze response after selection change remains retained but cannot reactivate generation. Returned instance/context must match the reviewed inventory before activation. Inspecting a historical route does not activate it for generation.

Optional generation occurs only through its explicit button, with prompt<=2000characters, maxTokens1–256 and timeout30000ms. VM fixture generation returns synthetic text/receipts; NO actual model generation occurred in verification. Requested settings remain separate from actual unknown model/instance/context/effort; null actual values display unknown. Invocation receipts are accessible through an explicit retained-receipts button. Any invalid/unloaded selection prevents the request. UI performs no provider load/unload operation. Operator-facing status says load explicitly in provider first.

## Read/reuse and source ownership

Read complete existing console.html before narrow insertion, existing console.js and research-console.js, console-evidence tests, shared operations schemas and broker inventory/freeze/generate implementation. Full coder-tdd-qa skill previously read and applied. Existing primary-tool reuse remains in authenticated shared HTTP/broker services (Wagalo/Wigolo), while Actor console concepts retain Crawlee Cloud provenance. This module directly reuses existing console transport/action bindings rather than creating another transport. The original Crawlee Cloud Angular UI cannot be directly transplanted into this no-framework browser console; this small picker is new integration glue. No upstream model-name fallback/automatic loader copied because it conflicts with explicit selected-route behavior.

Own paths: apps/model-console.js, one Models section/script include in apps/console.html, tests/model-console.test.mjs, this verification document. No server/operation/package metadata edited by this agent. No commit/push. Existing dirty work preserved.

## Baseline / TDD / falsification

Baseline command: node --test tests/console-evidence.test.mjs *> work/model-console-baseline.txt
First assertionRED command: node --test tests/model-console.test.mjs *> work/model-console-red.txt
Expanded regression command: node --test tests/model-console.test.mjs *> work/model-console-expanded-green.txt
Race reproductionRED command: node --test --test-name-pattern='late frozen route' tests/model-console.test.mjs *> work/model-console-race-red.txt
First race-fix run introduced an incorrectly scoped revision variable and failed2; its complete error output retained as work/model-console-fix-error.txt. Fixed variable location without weakening tests.
Explicit unloaded reproductionRED command: node --test --test-name-pattern='explicit unloaded flag' tests/model-console.test.mjs *> work/model-console-unloaded-red.txt
Final focused+adjacent command: node --test tests/model-console.test.mjs tests/console-evidence.test.mjs *> work/model-console-final-green.txt
Syntax command: node --check apps/model-console.js (exit0, no output).

Initial renderer test failed expected2choices/actual0 against minimal inert placeholder. Race failed because generation became enabled after instancechange; unloaded-state test failed because stale instance data was incorrectly trusted. Fixed after observed assertionRED. Supplemental tests verify exact IDs/contexts, unsupported generation, unknown contexts/effort, boolean effort, safe secretreference payload/no inventory-on-registration, explicit fixture-only generation, requested/actual receipt distinction, route invalidation and inventory failures. Existing retained-source passage behavior remains green. VM executes actual browser scripts; it is not source-string testing.

## Verification boundaries and open UI gaps

This agent did not open a browser, register live connections, probe providers, freeze live routes, generate/load/unload models or run OCR. Parent handles native desktop/narrow viewport and actual inventory-only browser verification after code freeze. Actual keyboard/screen-reader/color/scroll behavior is NOT VERIFIED by these VM fixtures. Shared CSS uses existing min-width0 grids and wrappedpre; no new wide table introduced.

No load/unload controls or load preflight form are exposed while gaming. Provider-native load is explicit outside this panel. Historical retained routes require known ID rather than a routes-list picker because there is no route-list operation. Invocation history is raw structured receipts rather than a searchable receipt selector. Optional generation currently has a fixed30second request budget and no UI Cancel button; bounded server cancellation exists at transport layer, but no browser cancellation behavior claimed. Model output is plain text; this is not evidence-grounded research synthesis. Inventory is refreshed manually and can change between refresh/freeze/providerpreflight; atomic residency remains unsupported and shown clearly. Deferred browser states/accessibility/secondbox/inference verification are reported, not claimed passed.

Security checklist: controls use shared bearer-authenticated call; secretreference is a name only; all model/provider strings/output rendered with textContent (no HTML/eval); exact effort checked again beforefreeze; server validates origin/schema/nativecapabilities; no secrets logged/bundled; no dependencies added. API fixtures have only synthetic credentials. New server endpointauth is parent-owned, unchanged in this slice. Performance: explicit refresh only, no extra polling/live model work; small DOM lists with no heavyweight libraries.
## model-console-baseline

```text
✔ opening a matched retained source requests its original passage offset (3.9385ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 142.7428

```

## model-console-red

```text
✖ model picker renders downloaded versus exact resident instances/context and only advertised effort values (2.6166ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 156.0622

✖ failing tests:

test at tests\model-console.test.mjs:13:1
✖ model picker renders downloaded versus exact resident instances/context and only advertised effort values (2.6166ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  0 !== 2
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:15:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 2,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## model-console-expanded-green

```text
✔ model picker renders downloaded versus exact resident instances/context and only advertised effort values (7.2278ms)
✔ unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean (3.8859ms)
✔ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (4.7808ms)
✔ connection registration submits only explicit origin/family/label and secret reference, and never probes or loads (2.7032ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 273.7411

```

## model-console-race-red

```text
✖ late frozen route cannot reactivate generation after the operator changes the selected instance (10.5007ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 279.1839

✖ failing tests:

test at tests\model-console.test.mjs:42:1
✖ late frozen route cannot reactivate generation after the operator changes the selected instance (10.5007ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:46:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## model-console-fix-error

```text
✔ model picker renders downloaded versus exact resident instances/context and only advertised effort values (9.2877ms)
✔ unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean (2.9512ms)
✖ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (5.2969ms)
✔ connection registration submits only explicit origin/family/label and secret reference, and never probes or loads (2.7576ms)
✖ late frozen route cannot reactivate generation after the operator changes the selected instance (7.8023ms)
ℹ tests 5
ℹ suites 0
ℹ pass 3
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 262.513

✖ failing tests:

test at tests\model-console.test.mjs:30:1
✖ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (5.2969ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /fixture response/. Input:
  
  ''
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:33:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: '',
    expected: /fixture response/,
    operator: 'match',
    diff: 'simple'
  }

test at tests\model-console.test.mjs:42:1
✖ late frozen route cannot reactivate generation after the operator changes the selected instance (7.8023ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /selection changed/i. Input:
  
  'revision is not defined'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:46:71)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'revision is not defined',
    expected: /selection changed/i,
    operator: 'match',
    diff: 'simple'
  }

```

## model-console-unloaded-red

```text
✖ explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances (9.4621ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 294.133

✖ failing tests:

test at tests\model-console.test.mjs:48:1
✖ explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances (9.4621ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:51:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

```

## model-console-final-green

```text
✔ opening a matched retained source requests its original passage offset (8.8103ms)
✔ model picker renders downloaded versus exact resident instances/context and only advertised effort values (8.6552ms)
✔ unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean (3.5812ms)
✔ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (3.5684ms)
✔ connection registration submits only explicit origin/family/label and secret reference, and never probes or loads (3.3493ms)
✔ late frozen route cannot reactivate generation after the operator changes the selected instance (6.284ms)
✔ explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances (6.0461ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 372.3594

```


## Parent's actual browser verification after code freeze

The parent agent reports an actual CUA browser pass against the normal token-file service (session3705). Registered an explicit local LM Studio connection in Siftwing only; native inventory read at2026-10-12T05:06:16.329Z reported15downloaded models and0resident instances. Selected halo/qwen3.8-27b-q6-fast was downloaded-only. Native reasoning advertised exactvalues off, low, medium, xhigh, on, defaultxhigh; picker kept providerdefault with no override. Freeze and Generate stayed disabled. No model load, generation or unload performed.

Parent observed desktop page width1265/window1280 and mobile pagewidth360/window375 with no horizontaloverflow; browser warn/error logs []. Screenshots: ../outputs/Siftwing-model-picker-desktop.png and ../outputs/Siftwing-model-picker-mobile.png. Viewport reset afterward; tab1 marked for handoff. These are parent-observed browser results, distinct from this agent's fixture tests. They establish current UI/inventory behavior, not successful model inference, GPU backend performance or atomic residency.
