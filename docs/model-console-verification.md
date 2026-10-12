# Model console verification

Latest hosted picker gate: 12 model-console fixtures plus one adjacent evidence-console fixture passed (13 total, 0 failed, 0 skipped; 234.9633 ms). `node --check apps/model-console.js` exited 0. This is synthetic DOM/HTTP fixture evidence, not a live hosted API or rendered browser proof. The original local gate below is retained as historical verification; the hosted extension and complete new RED/GREEN output follow at the end.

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


## Hosted picker extension

The same authenticated console transport now registers explicit OpenAI, Anthropic, and Gemini connections in addition to the existing LM Studio/Ollama flows. Hosted registration requires the corresponding fixed official origin and an environment secret-reference name; no token input, credential read, provider call, default mutation, or implicit inventory refresh is introduced. Family changes update help text without altering the endpoint field.

Hosted selection requires inventory kind hosted, source native-model-catalog, readiness CATALOG_AVAILABLE, and an exact listed native model ID. Explicit generation false is rejected; unknown generation capability remains labeled unknown until invocation. AUTH_UNAVAILABLE, AUTH_REJECTED, and CATALOG_UNAVAILABLE remain visible and cannot freeze. Hosted models expose no resident instances or inference context. Exact effort options require native-model-catalog metadata; caller-contract metadata is rejected and absent defaults display unknown. Hosted freeze sends no local instance or residency constraint. A returned route must preserve the selected exact ID, hosted kind, null instance/context, and not-applicable residency before enabling generation. Selection revisions prevent a stale hosted freeze response from enabling generation.

The panel labels hosted models and frozen routes as remote API execution with possible API billing. The local resident/context flows remain covered by the original six tests. The existing panel has no load/unload/preflight controls; none were added, and its resident-instance control is disabled for hosted catalogs. Only explicit bounded generation uses a frozen route. Shared broker validation remains authoritative.

New code is integration glue over the already reused Wagalo/Wigolo shared broker and existing console call/action bindings. No additional upstream import or dependency was necessary. Only apps/model-console.js, the Models section of apps/console.html, tests/model-console.test.mjs, and this document were changed by this agent in this slice. Concurrent unrelated work was preserved.

Baseline: six existing fixtures passed. Four meaningful hosted assertions then failed: a ready hosted catalog could not freeze; missing hosted auth incorrectly recommended loading a local model; caller-contract effort metadata enabled overrides; invalid hosted registration dispatched requests. The implementation corrected each failure and all ten tests passed. Two additional adversarial fixtures passed on their first run: late selection changes and fabricated hosted residency. They are supplemental coverage, not additional claimed RED reproductions.

Commands: `node --test tests/model-console.test.mjs` for baseline/RED/first GREEN, then `node --test tests/model-console.test.mjs tests/console-evidence.test.mjs` and `node --check apps/model-console.js` for the final focused gate. Exact output files are ../outputs/Siftwing-hosted-console-{baseline,red,green,final}.txt. Complete outputs follow.

No browser was opened by this agent for this extension. Actual empty-credential browser rendering, keyboard/screen-reader behavior, and live paid generation remain NOT VERIFIED here. No credentials, live model/API probes, model loading/unloading, OCR, application configuration changes, commit or push occurred. This gate is light fixture verification while the game memory constraint remains in force.
## Hosted console baseline

```text
✔ model picker renders downloaded versus exact resident instances/context and only advertised effort values (5.7791ms)
✔ unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean (2.3256ms)
✔ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (2.9434ms)
✔ connection registration submits only explicit origin/family/label and secret reference, and never probes or loads (1.6391ms)
✔ late frozen route cannot reactivate generation after the operator changes the selected instance (5.7082ms)
✔ explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances (2.0004ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 181.1923

```
## Hosted console red

```text
✔ model picker renders downloaded versus exact resident instances/context and only advertised effort values (6.8167ms)
✔ unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean (2.2389ms)
✔ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (2.7666ms)
✔ connection registration submits only explicit origin/family/label and secret reference, and never probes or loads (1.7862ms)
✔ late frozen route cannot reactivate generation after the operator changes the selected instance (4.5547ms)
✔ explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances (2.307ms)
✖ hosted catalog allows explicit exact-key freeze without fake residency or context and labels remote billing (2.5078ms)
✖ hosted auth gaps, unavailable catalog and unsupported model keep freeze disabled without local load advice (1.8131ms)
✖ hosted effort offers only native catalog metadata and ignores unsupported capability sources (1.8382ms)
✖ hosted registration requires explicit official origin and secret reference and never probes or generates (2.8709ms)
ℹ tests 10
ℹ suites 0
ℹ pass 6
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 214.2594

✖ failing tests:

test at tests\model-console.test.mjs:56:1
✖ hosted catalog allows explicit exact-key freeze without fake residency or context and labels remote billing (2.5078ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  true !== false
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:57:259)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: true,
    expected: false,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\model-console.test.mjs:59:1
✖ hosted auth gaps, unavailable catalog and unsupported model keep freeze disabled without local load advice (1.8131ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /AUTH_UNAVAILABLE/. Input:
  
  'No downloaded models reported. Load/download explicitly in the provider first.'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:60:369)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'No downloaded models reported. Load/download explicitly in the provider first.',
    expected: /AUTH_UNAVAILABLE/,
    operator: 'match',
    diff: 'simple'
  }

test at tests\model-console.test.mjs:63:1
✖ hosted effort offers only native catalog metadata and ignores unsupported capability sources (1.8382ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:64:222)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\model-console.test.mjs:66:1
✖ hosted registration requires explicit official origin and secret reference and never probes or generates (2.8709ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  2 !== 0
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:67:312)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 2,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

```
## Hosted console green

```text
✔ model picker renders downloaded versus exact resident instances/context and only advertised effort values (6.5545ms)
✔ unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean (2.7389ms)
✔ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (4.4557ms)
✔ connection registration submits only explicit origin/family/label and secret reference, and never probes or loads (2.0774ms)
✔ late frozen route cannot reactivate generation after the operator changes the selected instance (5.0266ms)
✔ explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances (2.5695ms)
✔ hosted catalog allows explicit exact-key freeze without fake residency or context and labels remote billing (2.032ms)
✔ hosted auth gaps, unavailable catalog and unsupported model keep freeze disabled without local load advice (6.4211ms)
✔ hosted effort offers only native catalog metadata and ignores unsupported capability sources (1.8101ms)
✔ hosted registration requires explicit official origin and secret reference and never probes or generates (1.957ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 205.9695

```
## Hosted console final

```text
✔ opening a matched retained source requests its original passage offset (3.9448ms)
✔ model picker renders downloaded versus exact resident instances/context and only advertised effort values (3.8029ms)
✔ unloaded, non-generation and unknown loaded context cannot freeze; boolean effort stays native boolean (1.3735ms)
✔ frozen-route generation is explicit and receipts keep requested settings apart from unknown actual attributes (1.7939ms)
✔ connection registration submits only explicit origin/family/label and secret reference, and never probes or loads (1.3792ms)
✔ late frozen route cannot reactivate generation after the operator changes the selected instance (3.4377ms)
✔ explicit unloaded flag and failed inventory keep freeze unavailable instead of trusting stale instances (2.465ms)
✔ hosted catalog allows explicit exact-key freeze without fake residency or context and labels remote billing (1.805ms)
✔ hosted auth gaps, unavailable catalog and unsupported model keep freeze disabled without local load advice (4.5743ms)
✔ hosted effort offers only native catalog metadata and ignores unsupported capability sources (1.0813ms)
✔ hosted registration requires explicit official origin and secret reference and never probes or generates (1.3052ms)
✔ late hosted freeze cannot reactivate generation after catalog selection changes (1.958ms)
✔ hosted route with fabricated residency cannot enable generation and billing hint does not mutate endpoint (1.0366ms)
ℹ tests 13
ℹ suites 0
ℹ pass 13
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 234.9633

```

## Parent rendered inspection

The existing owned console tab at `http://127.0.0.1:4310/` was reloaded to read the updated static files. Actual rendered inspection confirmed OpenAI, Anthropic and Gemini API options alongside LM Studio/Ollama. Selecting OpenAI displayed the required `https://api.openai.com` origin, required server credential reference and remote API billing note. The disconnected state retained disabled Freeze/Generate controls. No connection, credential or provider request was submitted; no model was loaded. The provider selection was restored to LM Studio afterward.

The exact-label Playwright lookup failed because it had no matching label; the observed DOM ID `modelFamily` was used successfully. Browser warning/error logs were empty. A screenshot at the default sidebar viewport is retained outside the public tree as `Siftwing-hosted-picker-observed.png`. This proves labels, selection and rendering only. The older running service was not restarted for this inspection, so this is not proof of live hosted registration or generation against the new broker implementation.
