# Siftwing CLI

> Current application: **dev57**. [Release notes](releases/0.1.0-dev.57.md) identify the unchanged unsigned installer, reused evidence and owner-skipped final clean-Windows lifecycle. Older M4/M5 milestone sections below describe versioned contracts; the [current manual](USER-MANUAL.md) governs setup and qualified routes.

For the full user and developer guide, see the [user manual](USER-MANUAL.md#22-cli).

Run `npm run cli -- <command> '<JSON arguments>'` from the checkout. An installed copy runs the same commands through `%LOCALAPPDATA%\Siftwing\bin\siftwing.ps1 <command> '<JSON>'`. Commands use the existing authenticated application service; `serve` starts that service, and `mcp` starts the existing stdio proxy.

| Command | Shared operation / behavior |
|---|---|
| `search` | `web_search` |
| `ask` | `ask_create`; question to sources, PDFs and a cited answer, through an explicit `routeId` |
| `research` | `research_create`; returns a durable job with an evidence packet; it does not write an answer |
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
| `help` | Prints usage; no server or token required |

Every canonical operation remains callable directly with its existing JSON schema. Model registration, freezing, generation and explicit residency operations therefore retain their existing names and contracts.

Subscription CLI registrations use distinct `claude-cli`, `codex-cli` and `gemini-cli` families with an explicit absolute `executablePath` and label, instead of an HTTP endpoint. They reject endpoint, secret-reference and GPU fields. Inventory checks executable presence and applicable pinned identity without executing a CLI or inspecting sign-in. Claude accepts an explicit exact model; each generation qualifies its empty native tool roster. Current source also supports pinned Codex CLI `0.162.0-alpha.2`, exact `gpt-6.1-sol` at medium: each invocation verifies native ChatGPT account sign-in, disables inherited tools/MCP and checks the outgoing empty tool roster. Credentials are not copied and host configuration is not changed. Codex does not report a provider-returned model ID; receipts distinguish that unknown from the configured selection. Native cited answers, cancellation and missing-login checks pass in source. Installed dev34 also produced assessed DeepSeek1017 LOW, native Claude, pinned native Codex and the explicit LM Studio profile answers with exact retained citation resolution; unchanged native negative/cancellation evidence is reused. CLI token limits are retained but not provider-enforced. Gemini setup and API-key route qualification are deferred by the owner. Those routes remain explicitly unqualified. Its existing production qualification gate stays closed. Prepared native Google-account glue is retained only as deferred development work and is not bundled as a qualified route. The console exposes these through the existing **Settings, Answer model** controls. Earlier [subscription transport evidence](subscription-transports-verification.md) and [broker evidence](subscription-broker-verification.md) are historical; current status is in [completion acceptance](COMPLETION-ACCEPTANCE.md).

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

Government-policy research now searches for official evidence even when secondary guides match, and prioritizes official-source acquisition; a final bounded rule-citation bridge may fetch one secondary rule page solely to follow its original government source. Secondary policy text cannot support the answer, and explicitly selected source URLs retain acquisition priority. Answer assessment accounts separately for explicit question parts and exposes an omitted part as not established. Exact quote, fact, name and qualification checks remain required. Relevant same-origin links are recovered from retained original HTML, including links omitted from extracted text, and followed through the existing guarded research queue. Topic-specific checklists retain their headings and full steps within the source budget. Missing or blocked official evidence can still prevent an answer.

Start the server with `SIFTWING_SECRET_M4_GATEWAY` in its environment. On this
machine, the authorized gateway guide identifies the existing local client key:

```powershell
$env:SIFTWING_SECRET_M4_GATEWAY = (Get-Content -LiteralPath '<path to your gateway key file>' -Raw).Trim()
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
model, usage and duration. Each console sentence has a numbered citation button that
opens its retained passage with the quote highlighted. Markdown links display as
link text (url), and other markdown symbols are removed for display only; stored
evidence, hashes and offsets are unchanged. These checks do not certify the
underlying source's truth.

`ask_create` now follows generation with one bounded support assessment through
that same frozen route, then reads the existing offline admission service. Only
admitted claims appear in the answer; the original draft and both receipts stay
available for inspection. Assessment failure leaves the answer empty with a named
failure. Model judgement is not certified truth. `synthesis_create` remains the
lower-level cited-draft operation; citation validation alone is not this contextual
assessment. Cancel on Ask settles its actual current child, including assessment.
The research-page Write answer button also follows generation with one bounded assessment and offline admission through the saved route. It preserves verbatim quote citations and withholding reasons, exports only the assessed projection, and cancels the actual generation or assessment child. Refresh never starts a model call. Historical drafts without an assessment cached in the current window are labelled unassessed and are not displayed as answers.

For explicit original scholarly-work questions, the web synthesis context is
restricted to retained title-matching sources of record. Government requirements
questions use relevant retained official government-domain sources. Missing
eligible originals or official guidance produces an evidence brief with
`ORIGINAL_SOURCE_NOT_RETAINED` or `OFFICIAL_SOURCE_NOT_RETAINED`; secondary
summaries are retained but cannot silently substitute. Explicit local collections
keep their selected evidence scope. Evidence bytes, hashes and offsets are unchanged.

Cancellation immediately commits `CANCELLED`; late generation cannot change it.
Gateway, authentication, timeout, prompt-budget and model-output errors are named
failures. The research result remains independently readable.

API: POST `/v1/tools/synthesis_create` (and the other canonical operation names).
MCP: `siftwing_synthesis_create`, `siftwing_synthesis_get`,
`siftwing_synthesis_result`, `siftwing_synthesis_cancel`, `siftwing_synthesis_export`.
The console's Collected sources screen has **Write answer**, **Cancel answer**,
clickable source citations, a withholding list and **Export answer JSON**.

## M5 PDFs and OCR

Research retains original PDF bytes with empty evidence text. On a retained PDF
source, **Read this PDF** starts the shared document service with an OCR toggle.
The console shows the conversion stage, then every page's method and outcome;
each page opens its text and original rendered image. New button requests omit
page and deadline limits unless explicitly entered. The document service defaults
to 500 pages and 600 seconds; explicit shorter limits remain supported.

The existing private Python runtime runs Docling and RapidOCR on CPU, one document
job at a time, with the unchanged 4 GiB worker RSS cap. Set these environment
variables before starting the server to override the defaults:

```powershell
$env:SIFTWING_DOCUMENT_MIN_FREE_GB = '6'
$env:SIFTWING_DOCUMENT_THREADS = '8'
```

The first value is the minimum available physical memory reserve in GiB. A memory
refusal reports the actual free memory and required reserve. The second controls
Docling's CPU threads and the four native thread environment settings. No engine,
model, package installation or stronger OCR route is selected by PDF processing.

Canonical operations work through the existing CLI against the running service:

```powershell
npm run cli -- document_create '{"evidenceId":"E...","ocr":true}'
npm run cli -- document_get '{"runId":"document-job-id"}'
npm run cli -- document_result '{"runId":"document-job-id"}'
npm run cli -- document_page '{"runId":"document-job-id","page":13}'
npm run cli -- document_page_image '{"runId":"document-job-id","page":13}'
npm run cli -- evidence_search '{"query":"retained page phrase"}'
npm run cli -- document_cancel '{"runId":"document-job-id"}'
npm run cli -- synthesis_create '{"researchRunId":"R...","documentRunIds":["document-job-id"],"maxCharsPerSource":12000}'
npm run cli -- synthesis_result '{"runId":"synthesis-job-id"}'
```

Document jobs finish with execution status `SUCCEEDED` and a `COMPLETE` or
`PARTIAL` result. The ledger retains extracted, uncertain, failed and skipped
pages. `document_page_image` returns the original page rendering as PNG base64.
Search reads completed document passages without copying their text into the
evidence table. PDF search hits include `documentId`, `documentRunId`, `page`,
`method` (`text-layer` or `ocr`) and canonical document offsets. Cancellation
settles the existing worker tree and returns `ABORTED`; progress retains the
actual Python worker PID while the job is running.

M5 allows baseline `documentRunIds` on the default gateway route, superseding
their M4 exclusion above. Other routes and enhancement jobs keep their existing
main path. The approved gateway and its environment-only secret remain unchanged.
The answer still contains at most 150 words in plain sentences, each backed by an
exact verbatim quote and citation. Every normalized fact token must occur in the supporting quote; a token found
only in the research question is insufficient. The other admission rules and
WITHHELD reasons are unchanged. PDF citations include the page and method and open the
page text with the quote highlighted, without an image overlay.

Human OCR review is optional. Baseline OCR can contribute automatically when its retained cells exactly reconstruct the passage, every cell has native confidence of at least 0.90, reading order is qualified, and the retained page image and provenance pass validation. Missing confidence, uncertain pages, conflicting text and ambiguous order remain withheld. This confidence threshold is an admission rule, not a calibrated probability of correctness.
Automatically admitted OCR is labelled **MACHINE-READ · NOT HUMAN-REVIEWED**. Use **Tools, Check scanned text** for optional comparison with the original page and a hash-bound decision. An uncertain or rejected decision prevents automatic admission of that page; an accepted exact span remains eligible. The same native admission proof is checked again after generation and during claim assessment. OCR still runs only when requested, and an uncertain page remains uncertain. The dev.25 Windows installer supplies the app-local Microsoft C++ dependencies used by OCR and XERJ; no machine-wide runtime install is required.
An all-withheld model answer is empty with its reason. These controls do not
certify a source's truth or the model's interpretation.

API uses POST `/v1/tools/<operation>` with the same JSON. MCP prefixes the same
operation names with `siftwing_`; it calls the same service as the console and CLI.

## Windows install � current local build

Run `Siftwing-Setup-0.1.0-dev.57.exe` from Windows Explorer. This single-file, unsigned
local installer bundles XERJ and the existing application, Node, Python and CPU
document runtime archives. It installs into the real `%LOCALAPPDATA%\Siftwing`
folder and refuses to install from a packaged-app context such as Codex. The
existing gateway is separate; an upgrade preserves its configuration and retained
data. Start Siftwing from its Start Menu shortcut. The saved answer model is
restored after the startup connection refresh, including after closing and reopening.

The older developer Windows kit contains `Install-Siftwing.cmd`, the four pinned ZIP archives,
`manifest.json` and the PowerShell installer scripts. Double-click the CMD file to
install into `%LOCALAPPDATA%\Siftwing`. It bootstraps a private Node runtime under
`%LOCALAPPDATA%\SiftwingBootstrap`; no system Node installation is needed.
The Start Menu then has **Siftwing** (start and open the signed-in local console),
**Stop Siftwing**, and **Uninstall Siftwing**.

On initial installation, pass the existing gateway key filename with
`-GatewayKeyFile <absolute path>` to `Install-Siftwing.cmd`, or to
`Manage-Siftwing.ps1 -Mode install -Manifest <manifest.json> -CachedNodeArchive
<node-windows-x64.zip> -Offline`. The key file path is the one shown in the M4
section above. `config.json` stores only `secretFiles.M4_GATEWAY`, not its contents.
At each start, the installed lifecycle reads that file, trims whitespace and sets
`SIFTWING_SECRET_M4_GATEWAY` only in the app's process environment. If the file
is unavailable, start JSON and `logs\lifecycle.log` name its path without exposing
the key, and a pre-existing environment value still passes through.

`Manage-Siftwing.ps1` accepts `-Mode plan|install|upgrade|rollback|uninstall`,
`-InstallRoot`, `-BootstrapRoot`, `-ShortcutFolder`, and `-GatewayKeyFile` on
install and upgrade. `-ShortcutFolder` defaults to
`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Siftwing`. Upgrade uses a new
manifest version and keeps the active and prior releases. With the app stopped,
rollback switches to the prior release without a manifest; running it again
switches back. Uninstall removes app binaries and shortcuts while retaining data,
config, receipts, logs and installer scripts. The separate bootstrap stays installed.

## M7 Console feedback

The installed Siftwing shortcut passes the local access key to the console, which
connects automatically. Every button shows `Working…` with a spinner while its
action runs, then an adjacent `Done` or plain-language error. The four long-job
buttons below say `Started. Progress is shown below.` instead, because the job is
still running; their progress panel says when it is done. The sticky header
shows the connection state, the latest error, and every active research, PDF,
cited-answer, Ask and page-render job with its stage and elapsed time. Select a
running job in that header to jump to its control.

Start research, Read this PDF, Write answer and Ask each have a progress
panel with state, stage and elapsed time. The PDF panel also shows an approximate
per-page duration. When research retains a PDF, the next step points to its
Read this PDF button; when that job completes, it points to Write answer.
The next control is brought into view and highlighted briefly. A completed answer
appears in the same research workspace with its source buttons and withheld
claims. Failed jobs show the error and a suggested next action.

## Local collection answers (stage 2)

Pass `collectionId`, `question`, and the approved gateway `routeId` to `ask_create` using the existing CLI/API/MCP operation. Read progress with `ask_get` and the answer with `ask_result`; `ask_cancel` uses the same cancellation lifecycle. This mode searches retained text and eligible PDF page passages through bundled local XERJ and does not acquire web sources. Local packets are stored separately from research runs. Existing document jobs read PDFs within maxDocuments/maxPages limits; ocr remains opt-in. High-confidence baseline OCR may support answers automatically, labelled machine-read, not human-reviewed; optional review and rejection remain available. Successful jobs with matching page/OCR limits are reused, so an explicit review becomes available to the next question. Page citations retain the document run, physical page, channel and exact offsets. The existing `evidence_search` operation remains unchanged.


Version0.1.0-dev.57 provides hybrid lexical and local semantic retrieval to saved-collection Ask, including validated PDF page spans. Local embeddings search overlapping retained-text chunks, with1000source/page spans and10000chunks per request. Exceeding these limits or unavailable embeddings yields lexical results plus a named omission. Similarity supplies candidates; existing assessment and exact citation checks still control admitted claims. Each Related sources Actor uses its own owned search runtime, avoiding contention with the server. See the completion record for exact installed qualification.

Ask allows 1,800 output tokens by default for the answer, verbatim quotes and citation structure. The cited answer remains limited to 150 words; an explicitly selected token limit is preserved.

Answer drafting divides explicit question parts into a bounded plan and prioritizes passages stating the requested actions before background eligibility lists. Claims still require exact retained quotations and pass the existing fact, name and context checks; the answer remains at most 150 words. Missing support stays visible in the coverage assessment. See the completion record for actual installed acceptance.

Research gives available refined searches their acquisition turn before draining queued navigation. Retained links remain eligible within the remaining fetch and time limits. This improves discovery opportunities; a finished job can still have partly answered or unestablished question parts, which remain visible.

Document deadlines convert remaining seconds to integer milliseconds before starting the worker, avoiding a rounding error that could reject a normal PDF read. The time limit is rounded down; extraction omissions and uncertain OCR remain explicit.


Ordinary web Ask uses Wigolo's imported planner through the model route you selected. An initial bounded planning request proposes complementary source searches. After acquiring evidence, Ask may use the same planner once to refine unused search slots. Both calls share the existing research deadline and never increase the search or fetch allowance. The research record retains the plan and model receipt. Suggested URLs remain untrusted acquisition leads. Eligible planned topic URLs keep Wigolo's original priority over discovered navigation pages, within the same authority, jurisdiction and guarded-download checks. Only fetched retained passages can support an answer. The retained-context refinement sees acquired passages, unused original queries and up to16unfetched search leads. It keeps useful query angles and proposed URLs, records reviewed evidence, and targets unresolved requested parts. Lead snippets cannot support answer claims. Eligible discovery leads are ranked using the already bundled local XERJ/MiniLM, inside the same research deadline. Planned intent is excluded from semantic scoring. If local ranking fails, the research record names its lexical fallback. Public-service modifiers prevent unrelated licensing categories from replacing the requested subject. Similarity selects acquisition candidates and does not verify facts. A discovered source gets an acquisition turn before a page's child navigation. Planned searches overlap in pairs without increasing the allowance; interrupted dispatches are recorded and not replayed. Newly refined URLs get an acquisition turn before old navigation. Retained anchor descriptions feed local ranking. If ranking fails, the run retains its named lexical fallback instead of repeatedly starting the engine. Substantive main content delivered over HTTP does not trigger rendering merely because scripts dominate the page bytes. Official-rule discovery includes legacy state government domains. DuckDuckGo source descriptions stay paired with their own organic result; sponsored rows cannot shift descriptions onto other URLs. Planning favors concise complementary topic queries. Alternative site scopes remain alternatives during bounded fallback searches. Ask also reuses up to four relevant saved-source URLs from its existing bounded Related sources recall, then rechecks them through guarded acquisition inside the same fetch budget; old saved text is not silently treated as a new download. Wigolo keyword recovery shares the original search allowance when all proposed queries are site-constrained and no unrestricted query has already run; it does not overwrite a complementary governing-rule query. Search results must respect a requested site scope, and a known different-state government page cannot replace the requested state authority. If planning is unavailable or malformed, Ask records the fallback and continues with Wigolo's keyword plan. Saved-collection Ask remains local and skips web planning. Answers distinguish eligibility restrictions from explicit required actions and retain exact citations and withheld reasons.
