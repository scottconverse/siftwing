# Hosted, document and CLI integration development slice

This draft extends the shared platform rather than running separate Wagalo/Wigolo servers. It adds selected Wigolo hosted text-adapter blocks, existing Wagalo bounded-response handling and document worker lifecycle code, with persistence, routing and transport glue. Installer cache verification adapts Wigolo's pinned runtime download flow. The source manifest now contains 58 imports, verified against upstream source bytes; document and installer target hashes use canonical LF Git content.

## Measured integration evidence

All currently completed fixture tests, with real OCR tests excluded:

```powershell
$siftwingFixtureTests=Get-ChildItem tests/*.test.* | Where-Object Name -NE 'documents.test.mjs' | Select-Object -ExpandProperty FullName
node --test --test-concurrency=1 $siftwingFixtureTests
```

Observed: 150 tests passed, 0 failed/cancelled/skipped/todo, 61972.3197 ms. The output is retained outside the public tree as `Siftwing-hosted-document-cli-fixtures.txt`. This includes existing Actor, research, evidence, local model, hardware, Python SDK and transport regressions, plus hosted broker/transport, document configuration/jobs, MCP naming, installer cache and CLI fixtures. Sequential execution limits concurrent resource demand; no real OCR or model inference was requested.

The six light tests in the excluded document file were run separately with this explicit selection:

```powershell
node --test --test-name-pattern='memory reserve|source fixture|requires retained|abort terminates|deadline terminates|service close' tests/documents.test.mjs
```

Observed: 6 passed, 0 failed/cancelled/skipped/todo, 5790.7502 ms (`Siftwing-document-light-regressions.txt`). They cover memory policy, ledger/passage identity and actual Python process startup cancellation/deadline/close, without document inference. The two OCR inference tests were not run while Scott was gaming.

`npm run check` inspected 183 public-tree files: zero credential-pattern findings; syntax checks passed. Node emitted its existing `stripTypeScriptTypes` ExperimentalWarning. Later additions need a fresh check before publication. No release gate or publication claim is made for this draft.

## Supported development behavior

- Hosted OpenAI, Anthropic and Gemini registration requires official origins and credential references. Native catalog fixtures drive immutable routes; generation receipts persist through SQLite close/reopen. Remote execution has no fabricated local GPU, residency or context claim. Alias/version equivalence remains unverified.
- Document jobs use retained original PDF evidence and shared durable runs. Cancellation waits for worker settlement, repeated close calls wait together, and interrupted jobs reopen as failed without replay. Explicit Python/artifact configuration is separate from verified dependency or inference state.
- HTTP and stdio MCP share the required `siftwing_*` names. CLI product verbs dispatch to the same operations; `serve` and `mcp` reuse existing entrypoints. The installed launcher and full combined doctor remain open.
- Installer assets require explicit byte counts and SHA256, verify cached files again, resume only exact ranges and validators, and reject cancellation before reuse. This is not a complete installer.

See the component verification reports for full baseline failures, assertion RED/GREEN evidence, fixture corrections and limitations.

## Acceptance still required

The original requirement ledger remains open. No live hosted generation or console hosted-picker result is proved by these fixtures. Subscription/custom adapters, integrated cited synthesis, full OCR and critical-value quality, stronger OCR routes, clean installation, both Windows machines, DSH, Mission Control, source discovery quality and final in-app acceptance remain required. The selected 27B model load and larger OCR runs remain deferred during gaming.
