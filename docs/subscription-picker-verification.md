# Subscription CLI picker verification

This slice extends the existing Models panel with explicit Claude/Codex/Gemini CLI families and an absolute executable path. It preserves local/hosted provider fields, file-only readiness, manual exact Claude model selection and honest qualification/limit labels. It does not discover or execute provider binaries, probe sign-in, load/unload models or generate automatically.

Read the full current console HTML, model-console implementation, all picker tests, current shared broker/subscription contracts and coder-tdd-qa skill before edits. Reused the actual existing console `call`/`action`/DOM glue, hosted/local picker state, immutable-route receipt rendering and late-result revision invalidation; these already consume the selected Wagalo/Wigolo-backed broker. No framework or dependency was added. This change is UI glue over existing shared operations, not another provider implementation.

Owned files: `apps/console.html`, `apps/model-console.js`, `tests/model-console.test.mjs` and this report. Other agents' dirty work was preserved. No apps/operations, broker, service, root metadata or source origins changed. Branch was `main`; no commit/push or service restart performed.

## User flow and states

Selecting a CLI family disables API origin and secret-reference controls without clearing their values. Registration sends only family, label and the explicit executable path. Switching back restores API controls with their prior values. Registered CLI connection labels display their executable rather than an undefined endpoint.

Explicit inventory refresh returns file-only readiness. The panel displays no pretend model catalog, context, resident instance, auth proof or billing claim. `RUNTIME_QUALIFICATION_REQUIRED` with executableFound=true enables manual exact Claude model input; blank/rolling alias/whitespace IDs cannot freeze. Missing executable and `TOOLS_NOT_PROVEN_DISABLED` keep freeze/generate disabled and display those exact gates. CLI effort remains disabled because the current inventory does not advertise an exact-model qualification contract; forged effort selection is rejected before dispatch.

Freeze sends the manually selected exact ID without instance/context/residency fields. Its response must have `kind:subscription-cli`, null context/instance and not-applicable residency before generation can be enabled. Selection/connection changes invalidate generation immediately; late route or inventory responses cannot reactivate an old selection. The panel labels auth/generation unverified until invocation and explicitly states that the requested CLI token limit is not enforced. Separate byte/deadline limits are described separately. Generate remains an explicit button action; fixture verification never exercised installed providers.

Loading, empty, unsupported, missing-executable, invalid selection, malformed route and late-response states were exercised through the actual browser JavaScript in the existing VM DOM/API fixture. Existing local/hosted fixture paths remained green. Rendered desktop/mobile layout and browser console inspection are parent-owned and pending this frozen source handoff; VM tests do not prove visual rendering or native CLI qualification.

## Security and falsification

- Trust-boundary input: absolute executable path is checked before registration; exact model IDs are bounded and reject rolling aliases/whitespace; shared strict schemas remain authoritative. Effort and returned route attributes are checked before dispatch/enabling generation.
- Authentication/authorization: no new endpoints; existing bearer-authenticated shared operations are reused.
- Secrets: API token remains the existing local-service token. CLI registration omits prior secret-reference/origin values; no credential content is read, configured, rendered or logged.
- Rendering/deserialization: DOM textContent and bounded existing shared JSON are reused; no innerHTML, eval, executable prompt or shell interpolation introduced. VM eval is the existing test harness only.
- Dependencies: no new dependency; dependency audit/install was unnecessary for this isolated UI glue.
- Falsification: forged catalog model/effort/residency, stale inventory/route, missing executable, unsupported CLI and rolling model aliases all kept dispatch or generation unavailable. Existing local/hosted behavior remains in the same 18-case fixture suite.

Known limitations: no native CLI model catalog or auth status, no currently advertised qualified CLI effort values, Codex/Gemini generation unsupported, real installed Claude tool isolation/generation remains unverified, CLI token ceiling unenforced. Native browser rendering is not claimed by this report.

## Exact test evidence

All runs used the single lightweight command `node --test tests/model-console.test.mjs`. No broad suite, model/provider/OCR, download/install, native process generation or service restart ran. The logs below retain complete summary/count lines and every RED failure; only per-test PASS spam is omitted. No warnings appeared in these runs.


### Baseline before edits

Command: `node --test tests/model-console.test.mjs`

Full log: `work/subscription-picker-baseline.txt`

```text
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 431.9349
```


### Behavioral RED before implementation

Command: `node --test tests/model-console.test.mjs`

Full log: `work/subscription-picker-red.txt`

```text
✖ CLI registration sends only explicit executable and keeps prior API fields unchanged (1.7695ms)
✖ Claude file-only readiness permits manual exact model freeze with unknown auth and unenforced token limit (0.9535ms)
✖ Codex Gemini missing executable and model aliases never enable CLI generation (1.5413ms)
✖ late Claude route and fabricated CLI residency cannot reactivate generation (2.174ms)
ℹ tests 16
ℹ suites 0
ℹ pass 12
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 196.57

✖ failing tests:

test at tests\model-console.test.mjs:76:1
✖ CLI registration sends only explicit executable and keeps prior API fields unchanged (1.7695ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    {
  +   endpoint: 'http://127.0.0.1:1234',
  -   executablePath: 'C:\\fixtures\\claude.exe',
      family: 'claude-cli',
      label: 'Explicit Claude',
  +   secretRef: 'PRIOR_API_KEY'
    }
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:77:431)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: { family: 'claude-cli', endpoint: 'http://127.0.0.1:1234', label: 'Explicit Claude', secretRef: 'PRIOR_API_KEY' },
    expected: { family: 'claude-cli', label: 'Explicit Claude', executablePath: 'C:\\fixtures\\claude.exe' },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at tests\model-console.test.mjs:79:1
✖ Claude file-only readiness permits manual exact model freeze with unknown auth and unenforced token limit (0.9535ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /file-only.*auth.*unverified/i. Input:
  
  'Downloaded models: 0 · resident instances: 0 · checked 2026-10-12T00:00:00Z. Residency guarantee: unknown.'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:80:298)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'Downloaded models: 0 · resident instances: 0 · checked 2026-10-12T00:00:00Z. Residency guarantee: unknown.',
    expected: /file-only.*auth.*unverified/i,
    operator: 'match',
    diff: 'simple'
  }

test at tests\model-console.test.mjs:82:1
✖ Codex Gemini missing executable and model aliases never enable CLI generation (1.5413ms)
  AssertionError [ERR_ASSERTION]: The input did not match the regular expression /TOOLS_NOT_PROVEN_DISABLED/. Input:
  
  'No downloaded models reported. Load/download explicitly in the provider first.'
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:83:390)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 'No downloaded models reported. Load/download explicitly in the provider first.',
    expected: /TOOLS_NOT_PROVEN_DISABLED/,
    operator: 'match',
    diff: 'simple'
  }

test at tests\model-console.test.mjs:86:1
✖ late Claude route and fabricated CLI residency cannot reactivate generation (2.174ms)
  AssertionError [ERR_ASSERTION]: Manual exact model starts explicit route freeze
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:87:605)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
```


### Initial GREEN

Command: `node --test tests/model-console.test.mjs`

Full log: `work/subscription-picker-green.txt`

```text
ℹ tests 16
ℹ suites 0
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 243.0408
```


### Final GREEN including falsification

Command: `node --test tests/model-console.test.mjs`

Full log: `work/subscription-picker-final-green.txt`

```text
ℹ tests 18
ℹ suites 0
ℹ pass 18
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 199.6685
```


## Rendered initial-state follow-up

Parent observed disconnected instance/effort controls enabled before inventory. Narrow initialization correction disables both initially; the new fixture also verifies valid native selection enables them. Prior final GREEN18 is the baseline for this follow-up. No provider execution or restart occurred. Parent rendered recheck remains pending.

Phase: red

Command: node --test tests/model-console.test.mjs

Full log: work/subscription-picker-initial-red.txt

✖ initial unknown model instance and effort stay disabled until valid native inventory is selected (3.6003ms)
ℹ tests 19
ℹ suites 0
ℹ pass 18
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 212.8828

✖ failing tests:

test at tests\model-console.test.mjs:13:1
✖ initial unknown model instance and effort stay disabled until valid native inventory is selected (3.6003ms)
  AssertionError [ERR_ASSERTION]: Unknown instance cannot be selected
  
  false !== true
  
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/model-console.test.mjs:14:40)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }

Phase: green

Command: node --test tests/model-console.test.mjs

Full log: work/subscription-picker-initial-green.txt

ℹ tests 19
ℹ suites 0
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 191.5385
# Parent rendered verification — 2026-10-12

The existing console tab at HTTP loopback port 4310 was reloaded to read the latest static HTML/JavaScript. Its older backend process (owned session 3705) was confirmed running and was not restarted. The page remained disconnected; no token, executable path, model ID, connection registration, inventory request or generation was submitted. These observations establish rendered controls, not live backend CLI qualification.

The provider picker visibly contains Claude subscription CLI (qualification required), Codex subscription CLI (generation gated), and Gemini subscription CLI (generation gated), alongside local and hosted API families. Selecting Claude enables its executable field and disables the API origin and secret-reference fields. Manual model input remains disabled until readiness. Instance, effort, Freeze and Generate controls were observed disabled after the initial-state fix. Billing/sign-in uncertainty and the unenforced CLI token request are explicitly labeled.

Responsive checks: desktop viewport 1280×900 had page/body widths 1265; mobile viewport 375×900 had page/body widths 360. Neither had horizontal overflow. The browser warning/error log was empty. Temporary viewport overrides were reset, and the family was restored to LM Studio. The tab was marked for continued work.

Screenshots retained outside the public repository: `outputs/Siftwing-CLI-picker-desktop.png` and `outputs/Siftwing-CLI-picker-mobile.png` in the parent workspace. Native executable access, sign-in, actual model/effort and provider-side tool isolation remain unverified.

