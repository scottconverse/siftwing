# Standalone hosted text adapters verification

Latest integrated fixture gate: 44 broker tests pass, zero failures. Hosted native inventory, frozen routes, durable shared invocation receipts and shutdown are integrated in the broker. No actual credential lookup, live paid generation, model load, app configuration change or subscription CLI implementation occurred. The standalone gate and its historical evidence follow; the integrated contract and subsequent RED/GREEN evidence are appended below.

## Scope and source reuse

Read the complete coder-tdd-qa skill, actual Wigolo src/integrations/cloud/llm/text-adapters.ts, existing Wagalo vendor http.ts bounded reader, local broker text-adapter.ts and source-origins.json before changing code. Baseline broker tests passed before changes. Root supplied the committed checkpoint 44350f8; unrelated document implementation files were present and left untouched. No commit or push by this agent.

Actual selected Wigolo request/text extraction blocks from callOpenAIText, callAnthropicText and callGeminiText are adapted to native REST in packages/broker/hosted-adapters.ts. The upstream model fallback to requested values and SDK lazy imports are replaced with truthful response attributes and bounded native transport. Anthropic joins all text blocks; Gemini reads native text parts and excludes thought blocks. The actual Wagalo readLimitedBytes is directly imported from the existing vendor; a signal-bound stream bridge supplies stalled-body cancellation. Upstream source commits, paths, license and SHA256 hashes are added to packages/broker/source-origins.json. No unused vendored source dump or new dependency.

## Contract

createHostedTextAdapters({fetchImpl?}) returns generate(args,{apiKey,signal?}). Explicit args: provider openai/anthropic/gemini, model, prompt, maxTokens, timeoutMs and optional reasoning:{value,supportedValues}. Limits: 200-character model identifier, prompt 200000 characters, output token budget 1–8192, deadline 1–300000 ms, response body 1000000 bytes. Gemini requires a bare native model identifier; resource prefixes and custom endpoints are not accepted in this slice. Inputs are strict: tools, image, endpoint and undeclared fields reject before dispatch.

The adapters call only the fixed official HTTPS origins. API credentials are supplied explicitly for a single invocation; there is no environment, database or credential-file lookup. OpenAI uses Bearer authentication, Anthropic x-api-key plus version 2023-06-01, and Gemini x-goog-api-key with no key in the URL. Redirects are refused, there are no retries or fallbacks, and no tools are sent. Incoming native tool/function/code execution envelopes anywhere in candidates/choices are failures, even if another candidate contains valid text. Truncated, empty, malformed and invalid-role answers reject. Private thinking text is not returned. Missing model/usage attributes remain null; requested model is never substituted for actual.

Returns {text,receipt}. Receipt contains requested model/effort/token budget/deadline, actual response model/version, unknown actual effort/context/instance, provider-reported usage counters, response ID, native finish reason and timestamps/duration. Input/output/cache-read/cache-write/reasoning/total counters remain separate and null when absent; no estimation or subtraction invents counters. The receipt excludes prompt, credentials, raw response and private thoughts. Errors contain fixed safe messages/status, never provider error bodies or raw JSON/network errors. This standalone module has no persistence, queue, route registry or lifecycle close; the integrating broker must supply these and the cancellation signal.

Reasoning support supplied by the caller is not independently verified provider/model capability. Every receipt labels reasoningSource:'explicit-caller-contract' when overridden and reasoningVerified:false. Missing support, unsupported selected value or undocumented native vocabulary denies the override. No model-name inference, effort equivalence, adaptive-thinking configuration or default effort is invented. Selecting an override still requires independent model-specific verification before full broker certification.

## Official documentation checked before implementation

Accessed 2026-10-12 UTC. [OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) documents messages, max_completion_tokens, nonstreamed text and reasoning_effort; the listed effort vocabulary is not universal model support. OpenAI request storage is explicitly false.

[Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create) supplies native request/authentication, content blocks and reported usage. [Anthropic effort](https://platform.claude.com/docs/en/build-with-claude/effort) documents top-level output_config.effort. Only this literal setting is sent when explicitly supported by the caller contract; no thinking mode is automatically imposed.

[Gemini generateContent](https://ai.google.dev/api/generate-content) documents contents/parts, generationConfig maxOutputTokens, text modalities, modelVersion, usageMetadata and thinkingConfig.thinkingLevel. Its native vocabulary is MINIMAL/LOW/MEDIUM/HIGH, with model-specific availability. [Gemini API authentication](https://ai.google.dev/gemini-api/docs/api-key) documents x-goog-api-key. These protocol shapes are source/document-backed; compatibility and semantics against real paid models remain NOT VERIFIED.

## Falsification and remaining limits

Assertion RED covered missing generation behavior, accepted unknown effort/tool fields, tool envelopes discarded, truncated answers accepted, non-normalized abort code, redirect classified merely as HTTP error and invalid response role accepted. Two additional falsification tests passed on first run after defenses existed: missing reported metadata stayed unknown, and a stalled body was cancelled at its deadline. They are not claimed as fresh RED cycles.

Tests also check credential-safe HTTP/JSON/network errors, byte limit, no retries, private thinking exclusion, later-candidate tool calls, malformed text objects, native effort case sensitivity and preservation of cache counters. Timeout aborts native fetch/stream and rejects a noncooperative late callback once it settles. It cannot prove remote provider computation or billing stopped immediately; an injected fetch implementation that never settles cannot be physically terminated by this module. Model aliases/version relationships and model-specific effort support remain integration responsibilities. No cloud account/model availability or paid end-to-end result was measured. No full-spec hosted adapter certification is claimed.

Security: strict input validation; fixed native origins and redirect rejection; credential retained only in request headers; no credentials/provider error body/prompt in receipts; no new external route, therefore route authentication belongs to root integration; no eval or rendering; JSON is parsed after bounded read and never executed; existing Zod/Wagalo dependencies only. Adjacent broker behavior was retested. No UI surface is introduced here.

## Exact baseline and RED/GREEN evidence

The commands and full outputs below retain all errors/failures/warnings and summary counts. No tests were skipped. node --check packages/broker/hosted-adapters.ts exited 0 without diagnostics. Read the full new adapter and test files after edits and parsed the final attribution manifest.
Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-hosted-baseline.txt
```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (44.8034ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (50.1023ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (51.8824ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (119.1355ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (12.1158ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (0.943ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (2.3346ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (2.9013ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (1.3433ms)
✔ equivalent native instance config key order does not invalidate a frozen route (1.1522ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (1.7472ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (3.0116ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (4.2513ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (2.4679ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.087ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (1.5209ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (2.2019ms)
✔ closed broker rejects load, unload and standalone admission before service calls (8.1798ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (9.4632ms)
✔ close during queued load admission waits for probe then prevents every mutation (3.7133ms)
ℹ tests 20
ℹ suites 0
ℹ pass 20
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 911.3886

```
Exact command: node --test tests/broker-hosted-adapters.test.mjs *> ../outputs/Siftwing-hosted-red1.txt
```text
✖ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (1.6473ms)
✖ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (0.4895ms)
✖ Gemini adapter maps native text parts and thinking level with model version and truthful usage (0.3211ms)
ℹ tests 3
ℹ suites 0
ℹ pass 0
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 193.818

✖ failing tests:

test at tests\broker-hosted-adapters.test.mjs:11:1
✖ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (1.6473ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'Answer.'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:12:190)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'Answer.',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\broker-hosted-adapters.test.mjs:14:1
✖ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (0.4895ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'First second.'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:15:191)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'First second.',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests\broker-hosted-adapters.test.mjs:17:1
✖ Gemini adapter maps native text parts and thinking level with model version and truthful usage (0.3211ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'First second.'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:18:183)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'First second.',
    operator: 'strictEqual',
    diff: 'simple'
  }

```
Exact command: node --test tests/broker-hosted-adapters.test.mjs *> ../outputs/Siftwing-hosted-green1.txt
```text
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (4.4471ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (0.3528ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (0.3127ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 401.5868

```
Exact command: node --test tests/broker-hosted-adapters.test.mjs *> ../outputs/Siftwing-hosted-red2.txt
```text
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (4.5583ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (0.5761ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (0.5265ms)
✖ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (1.0461ms)
✖ tool envelopes are refused across every provider including a later candidate rather than discarded (0.7242ms)
✖ truncated, refused and malformed text envelopes fail instead of producing a successful answer (0.4335ms)
✖ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (0.9793ms)
✖ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (1.4418ms)
ℹ tests 8
ℹ suites 0
ℹ pass 3
ℹ fail 5
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 399.3306

✖ failing tests:

test at tests\broker-hosted-adapters.test.mjs:21:1
✖ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (1.0461ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:23:537)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-hosted-adapters.test.mjs:26:1
✖ tool envelopes are refused across every provider including a later candidate rather than discarded (0.7242ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:28:74)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: { code: 'MODEL_TOOL_OUTPUT' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-hosted-adapters.test.mjs:30:1
✖ truncated, refused and malformed text envelopes fail instead of producing a successful answer (0.4335ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:32:74)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-hosted-adapters.test.mjs:34:1
✖ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (0.9793ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 20
  -   code: 'ABORTED'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:36:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: AbortError: This operation was aborted
        at new DOMException (node:internal/per_context/domexception:76:18)
        at AbortController.abort (node:internal/abort_controller:572:18)
        at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:35:52)
        at Test.runInAsyncScope (node:async_hooks:227:14)
        at Test.run (node:internal/test_runner/test:1402:25)
        at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
        at Test.postRun (node:internal/test_runner/test:1542:19)
        at Test.run (node:internal/test_runner/test:1467:12)
        at async Test.processPendingSubtests (node:internal/test_runner/test:974:7),
    expected: { code: 'ABORTED' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-hosted-adapters.test.mjs:39:1
✖ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (1.4418ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + 'MODEL_HTTP_ERROR'
  - 'MODEL_REDIRECT_REFUSED'
           ^
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:41:249)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'MODEL_HTTP_ERROR',
    expected: 'MODEL_REDIRECT_REFUSED',
    operator: 'strictEqual',
    diff: 'simple'
  }

```
Exact command: node --test tests/broker-hosted-adapters.test.mjs *> ../outputs/Siftwing-hosted-green2.txt
```text
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (14.7675ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (2.1127ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (2.3003ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (2.1663ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (5.0997ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (3.9853ms)
✔ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (38.343ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (5.5531ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 962.9254

```
Exact command: node --test tests/broker-hosted-adapters.test.mjs *> ../outputs/Siftwing-hosted-red3.txt
```text
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (13.6559ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (3.1479ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (1.4199ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (1.2026ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (3.746ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (3.8822ms)
✔ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (30.1307ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (7.6512ms)
✔ absent reported model and counters stay unknown and explicit caller effort is never provider verification (1.3319ms)
✔ a stalled provider response body is cancelled at deadline rather than hanging indefinitely (21.9398ms)
✖ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (2.9158ms)
ℹ tests 11
ℹ suites 0
ℹ pass 10
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 798.4017

✖ failing tests:

test at tests\broker-hosted-adapters.test.mjs:50:1
✖ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (2.9158ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:52:74)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'rejects',
    diff: 'simple'
  }

```
Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-hosted-final.txt
```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (58.2874ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (77.8921ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (56.1899ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (131.9285ms)
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (17.6088ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (2.3355ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (1.4955ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (1.6213ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (5.8244ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (4.7293ms)
✔ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (22.8567ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (6.6592ms)
✔ absent reported model and counters stay unknown and explicit caller effort is never provider verification (1.5552ms)
✔ a stalled provider response body is cancelled at deadline rather than hanging indefinitely (25.7529ms)
✔ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (4.5242ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (13.9994ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (3.3754ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (4.8965ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (6.1088ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (4.6742ms)
✔ equivalent native instance config key order does not invalidate a frozen route (1.6863ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (1.8022ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (2.4262ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (4.4378ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (1.9157ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.4495ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (2.1443ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (1.874ms)
✔ closed broker rejects load, unload and standalone admission before service calls (5.8969ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (9.4302ms)
✔ close during queued load admission waits for probe then prevents every mutation (2.8031ms)
ℹ tests 31
ℹ suites 0
ℹ pass 31
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1200.0034

```

## Shared broker integration

Read the existing broker index.ts, shared scheduler.ts, broker boundary tests and full standalone adapter/test before this integration. Read the full final changed code and tests after edits. Local resident routes retain their behavior. Public factory/method signatures remain the same; addConnection family enum adds openai, anthropic, gemini, and queueResourceId is an optional hosted-only field (1–100 characters). Hosted connections require an explicit secretRef and their fixed official HTTPS origin, and reject gpuId. Local connections reject queueResourceId. Labels/authentication references never select defaults.

Native inventory calls OpenAI /v1/models, Anthropic /v1/models and Gemini /v1beta/models with documented authentication. Catalog pages are bounded to ten requests or a 2000-model stopping threshold; coverage reports partial if a continuation remains. Selected IDs must be confirmed in native catalog; Gemini preserves its models/ resource key in routes and receipts. Inventory reports loaded:null and instances:[], no fabricated resident or actual inference context. Native input/output capacities are retained separately when reported; absence stays null. OpenAI and Anthropic catalog membership alone does not prove text generation availability, so generation:null and readiness.generationVerified:false remain until a successful invocation. Gemini declares supportedGenerationMethods and generation follows generateContent only. Source is native-model-catalog; readiness distinguishes CATALOG_AVAILABLE, AUTH_UNAVAILABLE, AUTH_REJECTED and CATALOG_UNAVAILABLE. Catalog errors retain credential-safe machine codes and HTTP status.

Fresh official model-list docs accessed 2026-10-12 UTC: [OpenAI models](https://developers.openai.com/api/reference/resources/models/methods/list), [Anthropic models](https://platform.claude.com/docs/en/api/models/list), [Gemini models](https://ai.google.dev/api/models). Anthropic native capabilities.effort exposes supported booleans for exact levels. Only explicitly true parent/level flags enable a frozen effort override, freshly rechecked inside the queue. OpenAI catalog effort metadata is absent; Gemini thinking boolean does not advertise exact levels, so their effort overrides reject. No caller supportedValues argument is accepted by broker routes/generation. Standalone caller-contract metadata remains unverified; integrated invocation capability records native-model-catalog only where this native evidence exists. Actual executed effort stays unknown even when support is verified.

Hosted routes freeze provider/origin/secretRef/logical queue/model/native effort support and carry kind:hosted, instance/context:null and residencyGuarantee:not-applicable. Explicit instance/preflight residency constraints reject; atomic residency rejects. preflightLoad/load/unload reject RESIDENCY_NOT_APPLICABLE before any hosted endpoint call. Hosted generation uses the existing durable modelInvocation table and active-operation tracking, rechecks catalog membership and effort, resolves the frozen secret reference, and invokes the reused adapter without retries/fallback. Changes to origin/provider/secretRef/queue identity fail ROUTE_CHANGED; disappearance fails MODEL_UNAVAILABLE. Prompt and token are excluded from persisted route/receipt.

Remote execution and local coordination are distinct: scheduler lane is hosted:<queueResourceId or family>, independent of endpoint/local GPU identity. Receipt.hardware is null; receipt.coordinator retains logical queue timing and any caller local observation; providerExecution is remote with unknown hardware and gpuPathVerified:false. Reported provider model/version remains separate from requested native key, and modelRouteMatch:not-verified accurately leaves alias/version equivalence open. Successful text transport does not establish semantic evidence correctness or model alias equivalence. Existing local GPU receipts remain unchanged.

The inherited baseline exposed 30/31 with a real late-result deadline failure. A deterministic assertion RED blocked timer dispatch briefly while elapsed deadline passed; implementation now checks monotonic elapsed time as well as abort signals, across queue/catalog/auth/generation. No late output can become successful merely because the timer has not yet fired. Shutdown integration found another assertion RED: a response opened immediately before cancellation was left uncancelled. The adapter now explicitly cancels an opened body before propagating late timeout/abort; physical stalled-stream cancellation and ABORTED persistence are tested with the caller scheduler preserved.

Final evidence includes actual shared SQLite close/reopen persistence, native Anthropic effort loss, Gemini resource ID conversion, auth 401 readiness, malformed generation, route changes, and active response stream shutdown. The added final falsification tests passed first run; no invented RED claim is made for them. All 20 original local broker tests pass. No heavy/full-repository test, live paid call, local hardware probe or model change was performed. Queue/storage exposure through HTTP/MCP/UI is a separate root/transport integration gate. Abrupt crash RUNNING receipt reconciliation, load/unload durable receipts, account/catalog live availability, actual paid response semantics, remote compute termination/billing stop and alias equivalence remain open.

The source origins already attribute the actually used Wigolo text blocks and Wagalo reader; native catalog persistence and route glue have no upstream source block to import. No dependency or credential-file access was introduced. Both node --check packages/broker/index.ts and node --check packages/broker/hosted-adapters.ts exited 0 without diagnostics.

## Exact integration evidence
Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-hosted-integration-baseline.txt
```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (59.099ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (71.3608ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (100.7557ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (126.7734ms)
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (15.3302ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (2.9864ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (2.2787ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (3.1394ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (3.6502ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (4.3968ms)
✖ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (28.6492ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (6.1967ms)
✔ absent reported model and counters stay unknown and explicit caller effort is never provider verification (0.9797ms)
✔ a stalled provider response body is cancelled at deadline rather than hanging indefinitely (14.9514ms)
✔ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (4.747ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (17.4899ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (1.7422ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (4.3247ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (12.207ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (3.2689ms)
✔ equivalent native instance config key order does not invalidate a frozen route (2.9754ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (2.8197ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (4.2081ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (3.8193ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (1.6052ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.5334ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (1.0796ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (2.2936ms)
✔ closed broker rejects load, unload and standalone admission before service calls (7.4775ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (10.1425ms)
✔ close during queued load admission waits for probe then prevents every mutation (11.6567ms)
ℹ tests 31
ℹ suites 0
ℹ pass 30
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1550.7328

✖ failing tests:

test at tests\broker-hosted-adapters.test.mjs:34:1
✖ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (28.6492ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:37:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: { code: 'TIMEOUT' },
    operator: 'rejects',
    diff: 'simple'
  }

```
Exact command: node --test --test-name-pattern='elapsed deadline' tests/broker-hosted-adapters.test.mjs *> ../outputs/Siftwing-hosted-deadline-red.txt
```text
✖ elapsed deadline rejects late output even before the timeout event can be delivered (21.1051ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 384.3118

✖ failing tests:

test at tests\broker-hosted-adapters.test.mjs:54:1
✖ elapsed deadline rejects late output even before the timeout event can be delivered (21.1051ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-adapters.test.mjs:56:2)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: { code: 'TIMEOUT' },
    operator: 'rejects',
    diff: 'simple'
  }

```
Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-hosted-deadline-green.txt
```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (29.2097ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (38.9132ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (26.3658ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (107.5563ms)
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (7.7852ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (0.7908ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (0.7313ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (1.316ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (2.2812ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (2.4544ms)
✔ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (25.3467ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (3.0887ms)
✔ absent reported model and counters stay unknown and explicit caller effort is never provider verification (0.442ms)
✔ a stalled provider response body is cancelled at deadline rather than hanging indefinitely (12.0434ms)
✔ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (1.6895ms)
✔ elapsed deadline rejects late output even before the timeout event can be delivered (14.6292ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (10.6218ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (1.2801ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (2.0929ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (2.2668ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (1.326ms)
✔ equivalent native instance config key order does not invalidate a frozen route (1.1913ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (0.7771ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (1.2864ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (2.0058ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (0.8989ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (0.4942ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (0.3843ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (0.9204ms)
✔ closed broker rejects load, unload and standalone admission before service calls (3.683ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (4.7101ms)
✔ close during queued load admission waits for probe then prevents every mutation (2.98ms)
ℹ tests 32
ℹ suites 0
ℹ pass 32
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 687.5432

```
Exact command: node --test tests/broker-hosted-integration.test.mjs *> ../outputs/Siftwing-hosted-integration-red1.txt
```text
✖ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (2.8123ms)
✖ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (0.6156ms)
✖ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (0.5044ms)
✖ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (0.6969ms)
ℹ tests 4
ℹ suites 0
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 686.4385

✖ failing tests:

test at tests\broker-hosted-integration.test.mjs:8:1
✖ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (2.8123ms)
  AssertionError [ERR_ASSERTION]: explicit hosted family registers
      at setup (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:6:475)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:9:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-hosted-integration.test.mjs:12:1
✖ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (0.6156ms)
  AssertionError [ERR_ASSERTION]: explicit hosted family registers
      at setup (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:6:475)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:13:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-hosted-integration.test.mjs:15:1
✖ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (0.5044ms)
  AssertionError [ERR_ASSERTION]: explicit hosted family registers
      at setup (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:6:475)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:16:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-hosted-integration.test.mjs:18:1
✖ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (0.6969ms)
  Error [ZodError]: [
    {
      "received": "openai",
      "code": "invalid_enum_value",
      "options": [
        "ollama",
        "lmstudio"
      ],
      "path": [
        "family"
      ],
      "message": "Invalid enum value. Expected 'ollama' | 'lmstudio', received 'openai'"
    },
    {
      "code": "unrecognized_keys",
      "keys": [
        "queueResourceId"
      ],
      "path": [],
      "message": "Unrecognized key(s) in object: 'queueResourceId'"
    }
  ]
      at get error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/node_modules/zod/v3/types.js:39:31)
      at ZodObject.parse (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/node_modules/zod/v3/types.js:114:22)
      at Object.addConnection (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:117:48)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:20:17)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    issues: [ { received: 'openai', code: 'invalid_enum_value', options: [Array], path: [Array], message: "Invalid enum value. Expected 'ollama' | 'lmstudio', received 'openai'" }, { code: 'unrecognized_keys', keys: [Array], path: [], message: "Unrecognized key(s) in object: 'queueResourceId'" } ],
    [errors]: [ { received: 'openai', code: 'invalid_enum_value', options: [Array], path: [Array], message: "Invalid enum value. Expected 'ollama' | 'lmstudio', received 'openai'" }, { code: 'unrecognized_keys', keys: [Array], path: [], message: "Unrecognized key(s) in object: 'queueResourceId'" } ]
  }

```
Exact command: node --test tests/broker-hosted-integration.test.mjs *> ../outputs/Siftwing-hosted-integration-red1-assertions.txt
```text
✖ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (2.7378ms)
✖ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (0.451ms)
✖ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (0.2374ms)
✖ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (0.6366ms)
ℹ tests 4
ℹ suites 0
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 767.8581

✖ failing tests:

test at tests\broker-hosted-integration.test.mjs:8:1
✖ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (2.7378ms)
  AssertionError [ERR_ASSERTION]: explicit hosted family registers
      at setup (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:6:475)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:9:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-hosted-integration.test.mjs:12:1
✖ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (0.451ms)
  AssertionError [ERR_ASSERTION]: explicit hosted family registers
      at setup (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:6:475)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:13:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-hosted-integration.test.mjs:15:1
✖ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (0.2374ms)
  AssertionError [ERR_ASSERTION]: explicit hosted family registers
      at setup (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:6:475)
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:16:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests\broker-hosted-integration.test.mjs:18:1
✖ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (0.6366ms)
  AssertionError [ERR_ASSERTION]: hosted connection with explicit remote queue registers
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:20:159)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

```
Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-hosted-integration-green1.txt
```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (99.3798ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (107.4616ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (56.4164ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (120.8031ms)
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (16.7915ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (2.2898ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (1.5993ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (1.7578ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (5.829ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (7.8066ms)
✔ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (27.9418ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (9.9218ms)
✔ absent reported model and counters stay unknown and explicit caller effort is never provider verification (2.2342ms)
✔ a stalled provider response body is cancelled at deadline rather than hanging indefinitely (22.2052ms)
✔ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (3.9987ms)
✔ elapsed deadline rejects late output even before the timeout event can be delivered (16.1141ms)
✔ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (15.8245ms)
✔ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (7.6912ms)
✔ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (5.5453ms)
✔ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (0.7431ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (20.7572ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (2.2343ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (6.2393ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (4.3921ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (3.2669ms)
✔ equivalent native instance config key order does not invalidate a frozen route (3.9875ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (4.2377ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (5.2421ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (10.8015ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (3.7521ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.0237ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (1.5918ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (3.0376ms)
✔ closed broker rejects load, unload and standalone admission before service calls (9.3633ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (14.7438ms)
✔ close during queued load admission waits for probe then prevents every mutation (10.9653ms)
ℹ tests 36
ℹ suites 0
ℹ pass 36
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1396.2228

```
Exact command: node --test tests/broker-hosted-integration.test.mjs *> ../outputs/Siftwing-hosted-integration-red2.txt
```text
✔ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (17.4544ms)
✔ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (9.3881ms)
✔ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (4.9808ms)
✔ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (1.0417ms)
✖ hosted generation uses frozen catalog route and durable invocation with a logical remote queue, never local GPU proof (6.0454ms)
✔ hosted readiness reports auth unavailability and catalog faults rather than an absent adapter (2.3922ms)
✖ hosted load/unload/admission and resident guarantees reject without endpoint calls (4.9305ms)
✖ missing native catalog model or changed frozen connection prevents hosted generation and persists its failed receipt (3.2174ms)
✖ close cancels and waits for active hosted response stream and saves ABORTED without closing caller scheduler (10.2908ms)
ℹ tests 9
ℹ suites 0
ℹ pass 5
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 968.0027

✖ failing tests:

test at tests\broker-hosted-integration.test.mjs:25:1
✖ hosted generation uses frozen catalog route and durable invocation with a logical remote queue, never local GPU proof (6.0454ms)
  Error: Selected resident instance changed or disappeared; choose a new route
      at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:13:43)
      at Object.generate (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:138:556)
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:27:209)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    code: 'RESIDENT_CHANGED',
    receiptId: '3891eeca-e295-4f20-a4c1-5fce64fabff8'
  }

test at tests\broker-hosted-integration.test.mjs:33:1
✖ hosted load/unload/admission and resident guarantees reject without endpoint calls (4.9305ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'MODEL_LOAD_ADMISSION_DENIED'
  -   code: 'RESIDENCY_NOT_APPLICABLE'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:34:273)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Model load denied by fresh memory/residency preflight; inspect the admission receipt
        at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:13:43)
        at executeResidencyAction (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:148:633)
        at async tracked (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:32:44)
        at async waitForActual (node:assert:646:5)
        at async strict.rejects (node:assert:769:25)
        at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:34:273)
        at async Test.run (node:internal/test_runner/test:1409:7)
        at async Test.processPendingSubtests (node:internal/test_runner/test:974:7),
    expected: { code: 'RESIDENCY_NOT_APPLICABLE' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-hosted-integration.test.mjs:36:1
✖ missing native catalog model or changed frozen connection prevents hosted generation and persists its failed receipt (3.2174ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'RESIDENT_CHANGED'
  -   code: 'MODEL_UNAVAILABLE'
    }
  
      at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:37:224)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Selected resident instance changed or disappeared; choose a new route
        at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:13:43)
        at Object.generate (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:138:556)
        at async waitForActual (node:assert:646:5)
        at async strict.rejects (node:assert:769:25)
        at async TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:37:224)
        at async Test.run (node:internal/test_runner/test:1409:7)
        at async Test.processPendingSubtests (node:internal/test_runner/test:974:7),
    expected: { code: 'MODEL_UNAVAILABLE' },
    operator: 'rejects',
    diff: 'simple'
  }

test at tests\broker-hosted-integration.test.mjs:39:1
✖ close cancels and waits for active hosted response stream and saves ABORTED without closing caller scheduler (10.2908ms)
  [AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    Comparison {
  +   code: 'RESIDENT_CHANGED'
  -   code: 'ABORTED'
    }
  ] {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: Error: Selected resident instance changed or disappeared; choose a new route
        at error (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:13:43)
        at Object.generate (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/broker/index.ts:138:556)
        at async waitForActual (node:assert:646:5)
        at async strict.rejects (node:assert:769:25),
    expected: { code: 'ABORTED' },
    operator: 'rejects',
    diff: 'simple'
  }

```
Exact command: node --test --test-name-pattern='hosted generation uses' tests/broker-hosted-integration.test.mjs *> ../outputs/Siftwing-hosted-integration-red2-assertion.txt
```text
✖ hosted generation uses frozen catalog route and durable invocation with a logical remote queue, never local GPU proof (15.9133ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 676.8086

✖ failing tests:

test at tests\broker-hosted-integration.test.mjs:25:1
✖ hosted generation uses frozen catalog route and durable invocation with a logical remote queue, never local GPU proof (15.9133ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + actual - expected
  
  + undefined
  - 'Verified fixture answer.'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:27:354)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'Verified fixture answer.',
    operator: 'strictEqual',
    diff: 'simple'
  }

```
Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-hosted-integration-green2.txt
```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (63.076ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (70.7959ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (52.2927ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (109.3277ms)
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (15.7855ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (2.9407ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (1.7085ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (2.2772ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (3.4892ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (3.3657ms)
✔ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (32.8323ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (8.6859ms)
✔ absent reported model and counters stay unknown and explicit caller effort is never provider verification (0.8019ms)
✔ a stalled provider response body is cancelled at deadline rather than hanging indefinitely (23.0655ms)
✔ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (3.4979ms)
✔ elapsed deadline rejects late output even before the timeout event can be delivered (16.7513ms)
✔ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (15.7392ms)
✔ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (7.6245ms)
✔ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (5.6369ms)
✔ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (1.7607ms)
✔ hosted generation uses frozen catalog route and durable invocation with a logical remote queue, never local GPU proof (5.8515ms)
✔ hosted readiness reports auth unavailability and catalog faults rather than an absent adapter (1.0568ms)
✔ hosted load/unload/admission and resident guarantees reject without endpoint calls (0.984ms)
✔ missing native catalog model or changed frozen connection prevents hosted generation and persists its failed receipt (4.1844ms)
✖ close cancels and waits for active hosted response stream and saves ABORTED without closing caller scheduler (2.6456ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (14.9884ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (1.7052ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (2.9955ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (3.91ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (2.2649ms)
✔ equivalent native instance config key order does not invalidate a frozen route (1.621ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (2.2548ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (3.3259ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (5.1134ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (1.8879ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.8425ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (0.897ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (4.3185ms)
✔ closed broker rejects load, unload and standalone admission before service calls (4.5836ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (10.7456ms)
✔ close during queued load admission waits for probe then prevents every mutation (4.9198ms)
ℹ tests 41
ℹ suites 0
ℹ pass 40
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1190.1792

✖ failing tests:

test at tests\broker-hosted-integration.test.mjs:39:1
✖ close cancels and waits for active hosted response stream and saves ABORTED without closing caller scheduler (2.6456ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/broker-hosted-integration.test.mjs:41:696)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

```
Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-hosted-integration-green3.txt
```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (108.5969ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (101.8005ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (64.1938ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (128.0125ms)
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (25.3555ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (2.8704ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (2.6844ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (3.113ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (25.3988ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (7.2456ms)
✔ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (27.9974ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (7.3185ms)
✔ absent reported model and counters stay unknown and explicit caller effort is never provider verification (2.6786ms)
✔ a stalled provider response body is cancelled at deadline rather than hanging indefinitely (26.6028ms)
✔ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (2.5888ms)
✔ elapsed deadline rejects late output even before the timeout event can be delivered (15.2003ms)
✔ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (23.9222ms)
✔ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (8.4035ms)
✔ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (4.286ms)
✔ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (0.9301ms)
✔ hosted generation uses frozen catalog route and durable invocation with a logical remote queue, never local GPU proof (4.602ms)
✔ hosted readiness reports auth unavailability and catalog faults rather than an absent adapter (1.8824ms)
✔ hosted load/unload/admission and resident guarantees reject without endpoint calls (1.204ms)
✔ missing native catalog model or changed frozen connection prevents hosted generation and persists its failed receipt (2.7825ms)
✔ close cancels and waits for active hosted response stream and saves ABORTED without closing caller scheduler (3.0015ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (21.127ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (2.7765ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (3.8387ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (6.2516ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (3.0047ms)
✔ equivalent native instance config key order does not invalidate a frozen route (1.9515ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (1.3121ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (4.3077ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (5.4115ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (4.3723ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (1.0409ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (0.7152ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (2.7129ms)
✔ closed broker rejects load, unload and standalone admission before service calls (6.0182ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (12.7134ms)
✔ close during queued load admission waits for probe then prevents every mutation (7.6474ms)
ℹ tests 41
ℹ suites 0
ℹ pass 41
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1443.2914

```
Exact command: node --test tests/broker*.test.mjs *> ../outputs/Siftwing-hosted-integration-final.txt
```text
✔ broker persists route and receipt in the existing platform DB across a genuine close/reopen (62.8387ms)
✔ provider body cap and credential-safe HTTP failure retain failed receipts without response or token leakage (60.2272ms)
✔ wrong actual route and unexpected tool output are rejected rather than displayed as text (46.408ms)
✔ overall deadline aborts a noncooperative late provider and records TIMED-OUT rather than success (117.3917ms)
✔ OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual (12.7312ms)
✔ Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage (1.4549ms)
✔ Gemini adapter maps native text parts and thinking level with model version and truthful usage (1.2955ms)
✔ unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch (2.0192ms)
✔ tool envelopes are refused across every provider including a later candidate rather than discarded (4.2851ms)
✔ truncated, refused and malformed text envelopes fail instead of producing a successful answer (7.1763ms)
✔ deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results (35.1632ms)
✔ HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry (4.7901ms)
✔ absent reported model and counters stay unknown and explicit caller effort is never provider verification (0.7798ms)
✔ a stalled provider response body is cancelled at deadline rather than hanging indefinitely (25.9303ms)
✔ invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer (2.5351ms)
✔ elapsed deadline rejects late output even before the timeout event can be delivered (15.5322ms)
✔ OpenAI catalog confirms exact IDs while hosted residency, effort and context stay unknown (13.2521ms)
✔ Anthropic native catalog effort booleans enable only exact supported values and paginated IDs (4.2392ms)
✔ Gemini preserves native catalog resource key and declared methods without guessing supported thinking levels (2.8984ms)
✔ hosted registry enforces official origin, explicit secret reference and separate logical queue identity (1.5957ms)
✔ hosted generation uses frozen catalog route and durable invocation with a logical remote queue, never local GPU proof (6.2908ms)
✔ hosted readiness reports auth unavailability and catalog faults rather than an absent adapter (1.3369ms)
✔ hosted load/unload/admission and resident guarantees reject without endpoint calls (1.4549ms)
✔ missing native catalog model or changed frozen connection prevents hosted generation and persists its failed receipt (2.2981ms)
✔ close cancels and waits for active hosted response stream and saves ABORTED without closing caller scheduler (2.1095ms)
✔ Anthropic frozen native effort is rechecked and Gemini generation preserves requested resource ID separately (6.9389ms)
✔ auth rejection and malformed generation remain explicit readiness and credential-safe durable failure (6.2239ms)
✔ hosted route and receipt survive actual shared SQLite close and reopen with secrets excluded (25.0568ms)
✔ Ollama inventory separates empty residency from downloaded capacity and preserves unknown effort (14.2979ms)
✔ LM Studio inventory retains every exact loaded instance with its actual context and native effort values (1.3576ms)
✔ route freezes exact instance/context/effort and strict atomic mode rejects before inference (2.2007ms)
✔ generation uses exact native instance, bounded text payload and durable measured/unknown receipt (3.7283ms)
✔ vanished resident route fails without generation or fallback and retains failed receipt (2.6868ms)
✔ equivalent native instance config key order does not invalidate a frozen route (2.0076ms)
✔ native adapter refuses malformed text instead of coercing objects into an answer (1.5688ms)
✔ Ollama adapter refuses incomplete nonstreamed output and sends exact advertised boolean effort (2.734ms)
✔ explicit LM Studio load/unload calls use documented native endpoints and cannot occur through inventory or freeze (3.8767ms)
✔ explicit Ollama load/unload names exact model and keeps residency mutations out of generation (2.0545ms)
✔ explicit load with unknown memory allocation estimates is denied before any residency mutation (0.9161ms)
✔ load preflight reports multiple exact resident instances as an explicit residency conflict (0.8234ms)
✔ broker close cancels its active generation and prevents a late provider answer being successful (2.8426ms)
✔ closed broker rejects load, unload and standalone admission before service calls (6.004ms)
✔ close aborts and physically awaits active unload without closing caller scheduler or cancelling unrelated work (8.6122ms)
✔ close during queued load admission waits for probe then prevents every mutation (3.8859ms)
ℹ tests 44
ℹ suites 0
ℹ pass 44
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 989.8732

```
