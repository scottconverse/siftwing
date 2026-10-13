# Siftwing CLI

Run `npm run cli -- <command> '<JSON arguments>'` from the checkout. The future installed `siftwing` launcher remains an installer requirement. Commands use the existing authenticated application service; `serve` starts that service, and `mcp` starts the existing stdio proxy.

| Command | Shared operation / behavior |
|---|---|
| `search` | `web_search` |
| `research` | `research_create`; returns a durable job, currently an evidence packet without synthesis |
| `extract` | `document_extract` |
| `ocr` | `document_create`; requires retained PDF evidence, returns a durable job |
| `jobs` | `runs_list`, or `run_get` with `runId` |
| `cancel` | `run_abort` with `runId` |
| `export` | `research_export` with `runId`, or `collection_export` with `collectionId`; exactly one required |
| `models` | `model_connections_list`, or `model_inventory` with `connectionId` |
| `serve` | Existing service entrypoint, configured through environment variables |
| `mcp` | Existing authenticated stdio proxy; stdout is reserved for MCP |
| `doctor` | Combined `doctor`: Node runtime, hardware policy, document configuration, registered connections and historical search receipts; live dependency/engine qualification remains open |
| `version` | Local package version; no server or token required |

Every canonical operation remains callable directly with its existing JSON schema. Model registration, freezing, generation and explicit residency operations therefore retain their existing names and contracts.

Subscription CLI registrations use distinct `claude-cli`, `codex-cli` and `gemini-cli` families with an explicit absolute `executablePath` and label, instead of an HTTP endpoint. They reject endpoint, secret-reference and GPU fields. Inventory inspects file presence only and performs no sign-in probe or CLI execution. Claude can freeze a manually selected exact model ID; each generation must qualify an empty native tool roster. Its token request is retained but not provider-enforced. Codex and Gemini generation remain gated until generation-only tool isolation is qualified. The console picker does not yet expose these CLI routes. See [subscription transport evidence](subscription-transports-verification.md) and [broker evidence](subscription-broker-verification.md).

```powershell
npm run cli -- search '{"query":"Longmont council"}'
npm run cli -- jobs '{"runId":"YOUR_RUN_ID"}'
npm run cli -- export '{"collectionId":"YOUR_COLLECTION_ID","format":"json"}'
npm run cli -- serve
npm run cli -- doctor '{"hardwareOverrides":{"profile":"generic"}}'
```

`SIFTWING_URL` defaults to `http://127.0.0.1:4310`. `SIFTWING_TOKEN`, or the token file under `SIFTWING_DATA_DIR`, authenticates calls. The URL must be HTTP loopback. `serve` uses the same port, data directory, token and optional Actor-root settings as `npm start`; it creates no second protocol or storage implementation. No command automatically loads a model. OCR may run only when explicitly requested, subject to the document service's resource limits.

## Verification

Before changes, restricted execution failed all 6 existing transport tests (4203.9383 ms), including actual `connect EACCES` loopback failures. Unchanged tests passed in unrestricted execution: 6/6, 7286.1861 ms. These results are retained in `Siftwing-cli-baseline.txt` and `Siftwing-cli-native-baseline.txt` outside the public tree.

CLI behavior assertion RED: 2 tests, 0 passed, 2 failed, 1401.2125 ms (`Siftwing-cli-commands-red.txt`). Version required an unavailable token, and `search` incorrectly called `/v1/tools/search`. After the implementation, CLI and existing transports passed 8/8, 7884.7772 ms (`Siftwing-cli-commands-green.txt`).

Additional actual entrypoint checks initially passed 2/3 and failed 1, 8819.5911 ms, because the new fixture supplied a token shorter than the existing 24-character authentication requirement. Correcting only the fixture token produced 3/3, 9826.3327 ms (`Siftwing-cli-entrypoints-green2.txt`). This fixture correction is not an implementation RED/GREEN claim.

The entrypoint test starts an owned service with an empty temporary data directory, observes unauthenticated HTTP rejection and authenticated health, then uses the real MCP SDK through `cli mcp` to list tools and call the same service. It shuts down its own processes. Other tests inspect exact authenticated command dispatch. These are interface checks, not search quality, OCR quality, synthesis, graceful in-flight Windows shutdown or installed-launcher proof.

## M3 research cancellation

`node apps/cli.mjs research_cancel '{"runId":"YOUR_RUN_ID"}'` cancels research through the same operation as API, MCP (`siftwing_research_cancel`) and the console. The retained terminal status is `CANCELLED`.

M3 engine controls: `[discovery] disabled_engines = ["duckduckgo"]` in the selected data directory's `siftwing.toml` reports that engine as unavailable and allows other configured engines to continue. Restart the service after editing configuration.

M3 collections: `collection_pin_source` takes `collectionId`, `evidenceId` and `pinned`. `cache_cleanup {}` clears disposable discovery indexes and preserves retained evidence and collections.

## M4 cited answers

Start the server with `SIFTWING_SECRET_M4_GATEWAY` in its environment. On this
machine, the authorized gateway guide identifies the existing local client key:

```powershell
$env:SIFTWING_SECRET_M4_GATEWAY = (Get-Content -LiteralPath 'C:\Users\scott\Documents\Codex\2026-10-11\files-pasted-by-the-user-yes\work\cliproxyapi\client-key.txt' -Raw).Trim()
npm start
```

The gateway URL is fixed to `http://127.0.0.1:8317/v1` and the model alias to
`codex-oauth-gpt-6.1-sol`. The application reads only its environment for the
credential. Do not put it in JSON arguments, source, configuration or receipts.
The M4.1 default has no alternate route or fallback. The gateway forwards to the existing
Codex OAuth account; source passages are sent through that approved route.

From another terminal using the same Siftwing service data directory and URL:

```powershell
node apps/cli.mjs synthesis_create '{"researchRunId":"YOUR_FINISHED_RESEARCH_RUN"}'
node apps/cli.mjs synthesis_get '{"runId":"RETURNED_SYNTHESIS_RUN"}'
node apps/cli.mjs synthesis_result '{"runId":"RETURNED_SYNTHESIS_RUN"}'
node apps/cli.mjs synthesis_cancel '{"runId":"RETURNED_SYNTHESIS_RUN"}'
node apps/cli.mjs synthesis_export '{"runId":"RETURNED_SYNTHESIS_RUN","format":"json"}'
node apps/cli.mjs evidence_page '{"evidenceId":"CITATION_EVIDENCE_ID","offset":0,"size":100}'
```

`routeId` is optional; the service registers and retains the approved gateway
route on first use. M4.1 applies per call when the route is absent or is that
gateway/model and no document or enhancement run IDs are passed. Other explicit
routes and attachment calls use the existing main path unchanged.

The M4.1 model returns `{text, quote, passageId}` per claim. `text` is one plain
sentence it writes; `quote` is a verbatim excerpt of the cited retained passage.
The answer joins admitted sentences and contains at most 150 words. Admission
requires an exact quote, every normalized number/time/date/dollar token in the
sentence to appear in the normalized quote, and every capitalized word after the
first word to occur in the quote, source title or research question. Fact
normalization lowercases, removes spaces, periods and commas, and removes `:00`.
Failed claims remain WITHHELD with their text and reason (`NO_CITATION`,
`QUOTE_NOT_FOUND`, `FACTS_NOT_IN_QUOTE`, `NAMES_NOT_IN_CONTEXT` or
`ANSWER_WORD_BUDGET`). An all-withheld answer is empty with an explicit reason.

Results retain `answer`, each claim's `text`, `quote` and `passageId`,
`claims[].citations[]` with `evidenceId`, exact quote offsets `start`/`end` and
original passage bounds, the withheld list, and the invocation receipt's reported
model, usage and duration. Each console sentence has a **[Source]** button that
opens its retained passage with the quote highlighted. Markdown links display as
link text (url), and other markdown symbols are removed for display only; stored
evidence, hashes and offsets are unchanged. These checks do not certify the
underlying source's truth.

Cancellation immediately commits `CANCELLED`; late generation cannot change it.
Gateway, authentication, timeout, prompt-budget and model-output errors are named
failures. The research result remains independently readable.

API: POST `/v1/tools/synthesis_create` (and the other canonical operation names).
MCP: `siftwing_synthesis_create`, `siftwing_synthesis_get`,
`siftwing_synthesis_result`, `siftwing_synthesis_cancel`, `siftwing_synthesis_export`.
The console's Research workspace has **Create cited answer**, **Cancel answer**,
clickable source citations, a withholding list and **Export answer JSON**.
