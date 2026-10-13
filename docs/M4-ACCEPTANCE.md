# M4 acceptance

Baseline: M3 `aa1f747`, fast-forwarded locally into main, then branch m4.
Started 2026-10-13 02:51:28 UTC (October 12, 8:51 PM Mountain).
Scope: one gateway route; cited synthesis over finished M3 evidence. No pushes.
Budgets: 4 active hours total, 40 minutes per row, 30 minutes without progress,
initial failed check plus at most two corrections per defect across rows.
One agent. Bounded-project-execution applies with the directive's budgets.
Scratch: work/m4-data only. Server lifecycle ledger: work/m4-processes.txt.
This file is also the compact execution note; no old handoff/log/status docs read.

| Row | Status |
|---|---|
| M4-1 Gateway | PASS |
| M4-2 Cited CLI answer | PASS |
| M4-3 Honest gaps | PASS |
| M4-4 Cancel | PASS |
| M4-5 Failure kinds | PASS |
| M4-6 Console | PASS |
| M4-7 Same everywhere | PASS |
| M4-8 Scoped suite | PASS |

## M4-1 — Gateway reachable

Read the specified Local-AI-OAuth-Gateway-Guide.md. Used its documented
client-key.txt only, loaded into SIFTWING_GATEWAY_API_KEY in process environment.
No config files, credential stores or other apps searched for a key.
No secret values printed or saved. Existing gateway was reused, not started.

Command (PowerShell; secret assignment reads only the guide's documented path):

```powershell
$env:SIFTWING_GATEWAY_API_KEY = (Get-Content -LiteralPath 'C:\Users\scott\Documents\Codex\2026-10-11\files-pasted-by-the-user-yes\work\cliproxyapi\client-key.txt' -Raw).Trim()
$body = @{model='codex-oauth-gpt-6.1-sol';messages=@(@{role='user';content='Reply with one short sentence confirming you can return text.'});max_tokens=64;stream=$false} | ConvertTo-Json -Depth 5
$watch = [Diagnostics.Stopwatch]::StartNew()
$reply = Invoke-RestMethod 'http://127.0.0.1:8317/v1/chat/completions' -Method Post -Headers @{Authorization=('Bearer '+$env:SIFTWING_GATEWAY_API_KEY)} -ContentType 'application/json' -Body $body -TimeoutSec 60
$watch.Stop()
# Retain only model, usage, elapsed time and returned text; clear environment afterward.
```

Pasted output:

```json
{
  "status": "PASS",
  "requestedModel": "codex-oauth-gpt-6.1-sol",
  "reportedModel": "gpt-6.1-sol",
  "inputTokens": 313,
  "outputTokens": 9,
  "durationMs": 3620,
  "text": "I can return text."
}
```

Credential-free receipt: work/m4-data/gateway-receipt.json.
Initial route check passed; no corrections. HTTP 401 and timeout are named in
the check's catch handler; product failure behavior is checked under M4-5.

Next: M4-2. Reuse existing synthesis services/transports where applicable.

## M4-2 — Cited answer through CLI

Reused existing synthesis service, durable jobs, gateway broker, CLI/API/MCP dispatch,
Wagalo validateClaims and Wigolo source budgeting. Read the Wagalo synthesis.ts and
Wigolo synthesis-local.ts sources and the retained Crawlee Cloud run contract;
Crawlee Cloud supplies run/storage contracts, not cited answer generation.
No broker repair or other route work. M4 glue restricts the route and admits only
exact retained excerpts; every citation narrows to its actual character offsets.
The one-button route registration stores only secretRef M4_GATEWAY; runtime reads
SIFTWING_SECRET_M4_GATEWAY from environment. Legacy document branches are not used.
M3 SQLite was snapshotted read-only with VACUUM INTO; retained evidence copied to
work/m4-data/app. M3 originals were not modified.

Commands:
```powershell
$env:SIFTWING_DATA_DIR = (Resolve-Path work/m4-data/app).Path
$env:SIFTWING_URL = "http://127.0.0.1:4321"
node apps/cli.mjs synthesis_create '{"researchRunId":"R3aaedd79-3e07-485a-b887-a59a94ea412c"}'
node apps/cli.mjs synthesis_result '{"runId":"20932f41-751c-40da-8a11-c87dc0854fa6"}'
node work/m4-data/cli-proof.mjs
```
The proof invokes CLI synthesis_get/result and evidence_page for every citation,
compares exact retained text, checks nonempty answer and counts <=300 words.
Pasted output:
```json
{
  "status": "PASS",
  "researchRunId": "R3aaedd79-3e07-485a-b887-a59a94ea412c",
  "runId": "20932f41-751c-40da-8a11-c87dc0854fa6",
  "executionStatus": "SUCCEEDED",
  "answer": "2026 City Council Schedule\n\nTuesdays at 7pm Council Chambers Civic Center 350 Kimbark St. Longmont, CO 80501 [E485f00e1-f8f2-445f-85ee-c22db8b273bb]\n\n[\n\nCity Council Meeting Agendas\n\n](https://longmont.primegov.com/public/portal) [E485f00e1-f8f2-445f-85ee-c22db8b273bb]",
  "words": 25,
  "claims": 2,
  "resolvedCitations": 2,
  "evidenceIds": [
    "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
  ],
  "reportedModel": "gpt-6.1-sol",
  "usage": {
    "inputTokens": 2372,
    "outputTokens": 237,
    "cacheReadTokens": 0,
    "cacheWriteTokens": null,
    "reasoningTokens": 91,
    "totalTokens": 2609
  },
  "durationMs": 11739
}
```

Process: server PID 53768, port 4321, recorded at start in work/m4-processes.txt.
An immediate CLI call ran before its token file was ready; readiness output was
then read and the CLI check passed. No synthesis defect correction was needed.
Next: M4-3, exercise withholding and an all-withheld answer.

## M4-3 — Honest gaps

Admission is conservative: accepted claim text must be an exact contiguous excerpt
of every cited retained passage. This establishes textual support, not independent
truth. Paraphrases, invented facts, unknown IDs and missing citations are WITHHELD
with their original model text. Claims beyond 300 words are withheld whole.
All withheld produces answer "", status EMPTY and an explicit empty reason.
No second model route or judgment call is used to admit claims.

Deterministic model-response fixtures exercise the actual synthesis service.
The real gateway answer is covered by M4-2; these fixtures prove specific bad-output
behavior without depending on a live model hallucinating on command.

Command:
```powershell
node --test tests/m4-synthesis.test.mjs
```
Pasted output:
```text
✔ M4 admits exact excerpts and withholds invented, unknown and uncited claims (4.8926ms)
ℹ {"accepted":["Council 😊 meets on Tuesdays at 7pm."],"withheld":[{"text":"Council meets on Fridays at 9pm.","status":"WITHHELD","reason":"NO_MATCHING_RETAINED_PASSAGE"},{"text":"Agendas are published online.","status":"WITHHELD","reason":"NO_MATCHING_RETAINED_PASSAGE"},{"text":"Agendas are published online.","status":"WITHHELD","reason":"NO_MATCHING_RETAINED_PASSAGE"}],"citation":{"evidenceId":"E1","start":0,"end":36}}
✔ M4 all-withheld output is empty with an explicit reason (0.9931ms)
ℹ {"status":"EMPTY","answer":"","emptyReason":"No model claims matched retained passages; the answer is empty.","withheld":[{"text":"Council meets every Friday.","evidenceIds":["E1"],"passageIds":["P1"],"status":"WITHHELD","reason":"NO_MATCHING_RETAINED_PASSAGE"}]}
✔ M4 does not silently shorten a claim when the answer exceeds 300 words (0.907ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 163.5752

```
Initial check passed; no defect corrections. Next: M4-4.

## M4-4 — Cancel

Reused synthesis_cancel across API, CLI, MCP and existing console binding.
Cancellation now commits CANCELLED immediately, aborts generation, and bars both
late success and late failure from writing over the cancelled output or run.
Console wording now describes terminal cancellation. The research page button
and observed console interaction are completed under M4-6.

Command:
```powershell
node --test tests/m4-cancel.test.mjs
```
The fixture deliberately ignores abort and returns success after cancellation.
It checks the full result and job remain identical, and research is untouched.
Pasted output:
```text
{"via":"API","status":"CANCELLED","elapsedMs":5,"lateResultChanged":false,"researchChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":216,"lateResultChanged":false,"researchChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":17,"lateResultChanged":false,"researchChanged":false}
✔ M4 cancel is terminal within 5 seconds through API CLI MCP; late output cannot change it (1040.3801ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1620.8844

EXIT_VERIFIED PID=31216 Get-Process=NOT_FOUND
```
Test server PID and port recorded at start. Get-Process verified its PID gone
after the test runner exited. Initial check passed; no corrections.
Next: M4-5.

## M4-5 — Named failures

Reused the working gateway broker unchanged. M4 translates gateway errors into
GATEWAY_UNAVAILABLE, GATEWAY_UNAUTHORIZED, GATEWAY_KEY_UNAVAILABLE and
GATEWAY_TIMEOUT; malformed claim JSON is MALFORMED_MODEL_OUTPUT. Prompt overflow
is PROMPT_BUDGET before any request. A job deadline is TIMED-OUT with TIMEOUT.
Even first-use route registration returns a named FAILED result instead of a crash.

Command:
```powershell
node --test tests/m4-failures.test.mjs
```
Uses the real broker, synthesis service and durable synthesis jobs with controlled
HTTP transport failures. No live gateway was stopped or reconfigured. A generated
ephemeral test credential stays in memory; no actual key appears in fixtures.
Checks original research run, packet and source are unchanged in every case.
Pasted output:
```text
{"case":"down","status":"FAILED","failure":"GATEWAY_UNAVAILABLE","researchChanged":false,"dispatched":1}
{"case":"401","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","researchChanged":false,"dispatched":1}
{"case":"budget","status":"FAILED","failure":"PROMPT_BUDGET","researchChanged":false,"dispatched":0}
{"case":"malformed","status":"FAILED","failure":"MALFORMED_MODEL_OUTPUT","researchChanged":false,"dispatched":2}
{"case":"timeout","status":"TIMED-OUT","failure":"TIMEOUT","researchChanged":false,"dispatched":1}
{"case":"401 during first route registration","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","crashed":false}
✔ M4 gateway down, 401, prompt budget, malformed output and timeout are named and preserve M3 (239.2255ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 694.5508

```
Retry ledger: all behavior assertions passed initially, but fixture cleanup lacked
research.close; one correction added the fixture method and the check passed.
No broker or deferred-feature repairs. Next: M4-6.

## M4-6 — Console

Actual Codex in-app browser at http://127.0.0.1:4321, using only the isolated
M4 service. Enter its local service token and Connect. In Research workspace:
select the completed council-meeting question, Inspect research, Create cited
answer. Observe progress and completion. Click Source 1 to open the exact retained
passage in a dialog; close it. Export answer JSON. Download completed and the
actual file was parsed to confirm it contains the answer and every citation.
The browser-managed download was collected into work/m4-data/downloads;
work/m4-data/console-answer.json is the validation copy. No gateway key entered
in the browser. No browser errors observed.

Pasted console output:
```text
The City Clerk collects the list(s) right before the meeting begins at 7:00 p.m.[Source 1]

There are various ways to view the livestream of the City Council meetings: * Via the [Interactive Agenda on the City’s Agenda Management Portal](https://longmont.primegov.com/public/portal). This method allows you to view the video, agenda and associated meeting materials in one window.[Source 1]

Withheld claims
No claims withheld.

Retained passage
https://longmontcolorado.gov/government/city-council-meetings/ · E485f00e1-f8f2-445f-85ee-c22db8b273bb · offsets 13712–13792
The City Clerk collects the list(s) right before the meeting begins at 7:00 p.m.

Exported answer and citations as one JSON file.
```

Parsed download:
```json
{
  "jobId": "734f10d9-c8b3-431b-8cfd-2aafdcbaf903",
  "status": "SUCCEEDED",
  "claims": 2,
  "citations": 2,
  "withheld": 0,
  "words": 56,
  "reportedModel": "gpt-6.1-sol"
}
```

Five screenshots in work/m4-data/screenshots:

1. [Start/progress](../work/m4-data/screenshots/01-progress.jpg)
2. [Completed answer and source buttons](../work/m4-data/screenshots/02-answer.jpg)
3. [Opened retained passage](../work/m4-data/screenshots/03-passage.jpg)
4. [Withholding list and terminal console cancellation](../work/m4-data/screenshots/04-withheld.jpg)
5. [JSON export confirmation](../work/m4-data/screenshots/05-export.jpg)

Also pressed Create cited answer, then Cancel answer during live generation.
Observed CANCELLED, disabled cancel control and no retained answer. After reloading
updated progress handling, the status remained CANCELLED with its named reason.
New frontend code keeps terminal errors and export confirmation visible across polls.

Process ledger: old owned PID 53768 stopped by that recorded PID and Get-Process
returned not found; replacement PID 628, same port 4321, recorded at start.
No product check failures or corrections in this row. Next: M4-7.

## M4-7 — Same everywhere

Command:
```powershell
node work/m4-data/same-everywhere.mjs
```
Reuses the real CLI and console generation evidence, then creates answers over
the same completed research through HTTP API and the actual cli mcp stdio proxy.
All four answers use the approved gateway and have the same citation evidence IDs.
Additionally reads the exact console-produced synthesis run through API, CLI and
MCP and compares the entire result against its actual downloaded JSON.
The research packet is compared before and after and remains identical.
Pasted output:
```json
{
  "status": "PASS",
  "researchRunId": "R3aaedd79-3e07-485a-b887-a59a94ea412c",
  "createdThrough": {
    "CLI": {
      "jobId": "20932f41-751c-40da-8a11-c87dc0854fa6",
      "evidenceIds": [
        "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
      ],
      "reportedModel": "gpt-6.1-sol"
    },
    "console": {
      "jobId": "734f10d9-c8b3-431b-8cfd-2aafdcbaf903",
      "evidenceIds": [
        "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
      ],
      "reportedModel": "gpt-6.1-sol"
    },
    "API": {
      "jobId": "65683783-331d-4fc9-bfcb-ab1341c71ffb",
      "evidenceIds": [
        "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
      ],
      "reportedModel": "gpt-6.1-sol"
    },
    "MCP": {
      "jobId": "f3dcc782-6b00-4239-bbe6-3580a6021ad8",
      "evidenceIds": [
        "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
      ],
      "reportedModel": "gpt-6.1-sol"
    }
  },
  "sameRetainedRun": "734f10d9-c8b3-431b-8cfd-2aafdcbaf903",
  "completeResultsEqualAcross": [
    "API",
    "CLI",
    "MCP",
    "console JSON export"
  ],
  "researchChanged": false
}
```

```text
EXIT_VERIFIED PID=61052 Get-Process=NOT_FOUND
```
MCP helper PID recorded at start with PORT=stdio and verified gone after close.
Initial check passed; no corrections. Next: M4-8, final scoped suite.

## M4-8 — Final scoped suite

Kept all 31 M3 test files in npm test and added exactly three M4 files:

- tests/m4-synthesis.test.mjs
- tests/m4-cancel.test.mjs
- tests/m4-failures.test.mjs

No M3 tests removed; deferred suites remain excluded as established by M3.
Final new M4 test duration is under four seconds total.

Stopped only the recorded remaining app server PID 628; Get-Process failed.
Closed the browser check tab. Final suite command, with scratch and process
recording confined to M4 paths:

```powershell
$env:TEMP = (Resolve-Path work/m4-data).Path + "\test-temp"
$env:TMP = $env:TEMP
$env:SIFTWING_PROCESS_LEDGER = (Get-Location).Path + "\work\m4-processes.txt"
$env:NODE_OPTIONS = "--import=file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/work/m4-data/process-ledger.mjs"
npm test
# Parent shell then checks every newly recorded Windows PID with Get-Process.
```

The one-use scratch preload records test-owned listeners and MCP stdio children;
it does not change product behavior. Every newly recorded PID was checked after
the suite returned and was absent. All 19 distinct PIDs in the ledger have
Get-Process=NOT_FOUND proof. No EXIT_NOT_VERIFIED entries.

Pasted final suite output:

```text

> siftwing@0.1.0-dev.2 test
> node --test tests/check.test.mjs tests/cli-commands.test.mjs tests/collections.test.ts tests/config-loader.test.mjs tests/config-runtime.test.mjs tests/console-evidence.test.mjs tests/discovery-records.test.mjs tests/discovery-service.test.mjs tests/discovery-sitemap.test.mjs tests/discovery.test.ts tests/download-budget.test.mjs tests/evidence.test.ts tests/extraction-landmark.test.mjs tests/extraction-schema.test.mjs tests/integration.test.mjs tests/m3-cancel.test.mjs tests/m3-limits.test.mjs tests/m3-page-kinds.test.mjs tests/mcp-names.test.mjs tests/platform.test.mjs tests/primegov-acquisition.test.mjs tests/research-budgets.test.mjs tests/research-lifecycle.test.mjs tests/research-outcomes.test.mjs tests/research-passages.test.mjs tests/research-records-canonical.test.mjs tests/research-records-intent.test.mjs tests/research-records.test.mjs tests/research-transports.test.mjs tests/research.test.mjs tests/transports.test.mjs tests/m4-synthesis.test.mjs tests/m4-cancel.test.mjs tests/m4-failures.test.mjs

(node:36216) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (1.3669ms)
✔ public-tree scanner detects private keys but permits credential references (1.0465ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (447.3308ms)
✔ version is local and help advertises every required product CLI verb (1226.5513ms)
✔ serve starts the owned authenticated service and mcp uses that same live service (2573.3833ms)
✔ product CLI verbs dispatch exact JSON to existing authenticated operations (4694.3821ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (49.7417ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (61.0663ms)
✔ retained search locates passages using original Unicode character offsets (61.8812ms)
✔ explicit bounded TOML policies normalize without defaults, leaking path/content or mutating configuration (534.0048ms)
✔ startup TOML policy reaches shared service consumers and changes only after restart (990.6109ms)
✔ opening a matched retained source requests its original passage offset (8.0119ms)
✔ records search uses actual configured catalog and strict bounded POST, retains native provenance and downloads only selected IDs under robots (211.6363ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (178.0053ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (107.2297ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (96.2744ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (384.1553ms)
✔ robots named agent rules block acquisition without fetching disallowed source (107.313ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (64.3398ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (133.383ms)
✔ explicit schema completion uses the shared broker and rejects controls before acquisition (281.4614ms)
✔ PDF acquisition retains original bytes for document processing without treating binary content as source passages (117.8208ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (148.3737ms)
✔ caller schema extraction shares strict operation validation and retained evidence without network (96.803ms)
✔ failed general discovery hands explicit Longmont intent to bounded retained sitemap candidates (179.8523ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.7262ms)
✔ explicit attachment bytes are guarded, cache-checked and durably propagated through ordinary/native research (440.0508ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (50.8506ms)
✔ evidence get and page detect modified extracted text without matching stored hash (89.7343ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (107.7894ms)
✔ primary landmark retains conditional introduction beside a larger article and table (43.332ms)
✔ deterministic schema fields require locally valid types and unique exact retained leaf bindings (85.1214ms)
✔ explicit schema completion preserves deterministic fields and bounds protocol repair, grounding and settlement (50.4831ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (12474.7024ms)
{"via":"API","status":"CANCELLED","elapsedMs":1413,"lateResultChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":1524,"lateResultChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":1413,"lateResultChanged":false}
✔ M3-6 research_cancel is shared, bounded, terminal and rejects late search results (5760.016ms)
{
  "status": "SUCCEEDED",
  "gaps": [
    {
      "url": "https://fixture.example/redirect",
      "code": "SSRF_DENIED"
    },
    {
      "url": "https://fixture.example/big",
      "code": "BODY_LIMIT"
    },
    {
      "url": "https://fixture.example/slow",
      "code": "TIMEOUT"
    }
  ],
  "budget": {
    "deadlineMs": 15000,
    "requestTimeoutMs": 7000,
    "requestBudgetScope": "logical searches and source fetches; robots checks and bounded redirects are additional requests",
    "maxDownloadBytes": 1024,
    "maxSearches": 1,
    "maxFetches": 3,
    "searchesUsed": 1,
    "fetchesUsed": 3,
    "remainingMs": 7821
  },
  "privateTargetRequested": false,
  "streamClosed": true,
  "sentBytes": 2048
}
✔ M3-11 private redirects, streaming byte limits and timeouts are recorded in a bounded research result (7500.8289ms)
{
  "status": "SUCCEEDED",
  "gaps": [
    {
      "url": "https://fixture.example/blocked",
      "code": "HTTP_403"
    },
    {
      "url": "https://fixture.example/empty",
      "code": "EMPTY_PAGE"
    },
    {
      "url": "https://fixture.example/shell",
      "code": "JAVASCRIPT_SHELL"
    }
  ],
  "retainedSources": [
    {
      "url": "https://fixture.example/empty",
      "completeness": "partial"
    },
    {
      "url": "https://fixture.example/shell",
      "completeness": "partial"
    },
    {
      "url": "https://fixture.example/readable",
      "completeness": "full"
    }
  ]
}
✔ M3-4 names HTTP 403, empty 200 and JS shell while continuing to retain readable evidence (537.9267ms)
{"via":"API","status":"CANCELLED","elapsedMs":12,"lateResultChanged":false,"researchChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":457,"lateResultChanged":false,"researchChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":33,"lateResultChanged":false,"researchChanged":false}
✔ M4 cancel is terminal within 5 seconds through API CLI MCP; late output cannot change it (2616.488ms)
{"case":"down","status":"FAILED","failure":"GATEWAY_UNAVAILABLE","researchChanged":false,"dispatched":1}
{"case":"401","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","researchChanged":false,"dispatched":1}
{"case":"budget","status":"FAILED","failure":"PROMPT_BUDGET","researchChanged":false,"dispatched":0}
{"case":"malformed","status":"FAILED","failure":"MALFORMED_MODEL_OUTPUT","researchChanged":false,"dispatched":2}
{"case":"timeout","status":"TIMED-OUT","failure":"TIMEOUT","researchChanged":false,"dispatched":1}
{"case":"401 during first route registration","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","crashed":false}
✔ M4 gateway down, 401, prompt budget, malformed output and timeout are named and preserve M3 (340.9929ms)
✔ M4 admits exact excerpts and withholds invented, unknown and uncited claims (13.558ms)
ℹ {"accepted":["Council 😊 meets on Tuesdays at 7pm."],"withheld":[{"text":"Council meets on Fridays at 9pm.","status":"WITHHELD","reason":"NO_MATCHING_RETAINED_PASSAGE"},{"text":"Agendas are published online.","status":"WITHHELD","reason":"NO_MATCHING_RETAINED_PASSAGE"},{"text":"Agendas are published online.","status":"WITHHELD","reason":"NO_MATCHING_RETAINED_PASSAGE"}],"citation":{"evidenceId":"E1","start":0,"end":36}}
✔ M4 all-withheld output is empty with an explicit reason (3.2727ms)
ℹ {"status":"EMPTY","answer":"","emptyReason":"No model claims matched retained passages; the answer is empty.","withheld":[{"text":"Council meets every Friday.","evidenceIds":["E1"],"passageIds":["P1"],"status":"WITHHELD","reason":"NO_MATCHING_RETAINED_PASSAGE"}]}
✔ M4 does not silently shorten a claim when the answer exceeds 300 words (3.4558ms)
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (553.1466ms)
✔ prefixed direct search cancellation reaches actual fixture work through HTTP and stdio (1035.0119ms)
✔ documented extract/research/status/cancel verbs dispatch their shared operations without native work (93.111ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (1325.3955ms)
✔ Actor registry is persistent across restart (91.9195ms)
✔ Actor run refuses changed source revision (58.1099ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (24.6009ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (14261.3929ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (1386.3387ms)
✔ abort and timeout stop live Actor and its child without late writes (5120.7324ms)
✔ schedule fires once and webhook outbox retries after restart (626.7198ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (1367.0228ms)
✔ real Apify Actor persists dataset, records and task after restart (613.0811ms)
✔ PrimeGov schedule records retain bytes, explicit dates and document relationships; empty and malformed are distinct (168.2803ms)
✔ PrimeGov portal HTML stays partial even when menu and form text are long (160.1696ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (87.6206ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (87.4972ms)
✔ research refuses requirement support referencing absent retained evidence (67.7291ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (246.9461ms)
✔ research active deadline budget persists across pause and resume (3100.2799ms)
✔ direct Platform close physically interrupts active research before closing its shared database (62.8167ms)
✔ generic year-end document relation persists from the current parent when download exceeds the bound (132.7949ms)
✔ generic collector follows ordinary documents without specializing page headings into legal searches (133.5968ms)
✔ document follow-through uses remaining allowance and traverses generic portal attachment links (306.7636ms)
✔ partial sitemap discovery stays PARTIAL even when the acquired page satisfies its requirement (106.2312ms)
✔ attachment discovery uses the exact new acquisition rather than an older same-URL record (89.6777ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (65.0241ms)
✔ partial source matching all requirements remains PARTIAL (78.1325ms)
✔ repeated failing discovery does not evade the physical search-call budget (73.3709ms)
✔ explicit seed source is acquired before ranked alternatives consume the fetch budget (63.8972ms)
✔ requirement tracks preserve explicit question context for municipal discovery (2.8014ms)
✔ research passage offsets match retained source after trimming whitespace (2.0283ms)
✔ research uses generic planning unless legal mode is explicitly requested (2.1645ms)
✔ bounded passages retain complete Markdown destinations and do not clip links at the character budget (1.4772ms)
✔ paragraph context preserves conditional openings and later authority facts within existing bounds (0.5106ms)
✔ collector-canonical native URL resolves only its pinned record identity and preserves the native download route (3.2866ms)
✔ meeting and agenda discovery does not become a proceedings-only records search (4.4368ms)
✔ bounded research selects catalogue-confirmed native records, retains PDF/provenance offline and preserves failed discovery gaps (273.5548ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (197.8055ms)
✔ HTTP research controls share durable runs and return honest partial packets (85.6692ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (95.0755ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (68.8029ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (110.3844ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (228.5242ms)
✔ generic default question preserves late named subject within the query character allowance (3.527ms)
✔ generic research query preserves custom requirement after a long question and unrelated context (1.6891ms)
✔ research surface tokens prevent substring navigation from consuming the only acquisition (85.2664ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (84.5948ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (628.2539ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (10269.5811ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (84.837ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (63.9963ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (713.4426ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (771.6151ms)
ℹ tests 96
ℹ suites 0
ℹ pass 96
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 25839.7003
NPM_TEST_EXIT=0 DURATION_MS=26940

```

Final process check (PowerShell):

```powershell
$remaining = @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq "node.exe" -and $_.CommandLine -match "apps[\\/]server\.mjs" } | Select-Object ProcessId,CommandLine)
ConvertTo-Json -InputObject $remaining
```

Pasted output:

```json
[]
```

Scratch size after services and tests exited:

```json
{"path":"work/m4-data","files":207,"bytes":7215988,"MiB":6.882}
```

M3 scratch was retained untouched. No gateway process started, stopped or changed.
All eight rows PASS. Final scoped suite passed on the first run. The only failed
behavior-check cleanup in M4 was the missing fixture close method in M4-5, fixed
once. No unresolved defects, no further authorized step required.
Active execution observed from 02:51:28 to 03:27:18 UTC, about 36 minutes.
All row, no-progress, retry and total budgets remained within the directive.
No pushes, packages, subagents, other model routes or old-spec document reads.

## M4.1

Baseline: m4 at 50a27c1. Started 2026-10-13 04:04:23 UTC.
Budget: 90 active minutes total, 30 minutes without progress, initial failure plus
two corrections per defect. Same process/PID rules; scratch under work/m4-data.
No new test files. No old-spec docs read. Only this acceptance addition, the
README current-milestone paragraph and CLI M4 section change as documentation.

| Pass line | Status |
|---|---|
| A — Two real council answers | PASS |
| B — New budget research | PASS |
| C — Console withholding fixture | PASS |
| D — Main path restored | PASS |
| E — Same everywhere | PASS |
| F — Suite and process proof | PASS |

### A — Two real council answers

Initial two real gateway syntheses both passed. No prompt or admission changes
were needed to make A pass. Prompt is generic and includes no question-specific
wording. Quote, fact normalization and capitalized-name rules were not loosened.
First generation used the CLI; second used the console button. For each, the
check reads synthesis_result and resolves every exact quote with evidence_page.

Commands:
```powershell
node work/m4-data/m4-1/council-check.mjs a1
# Console: select finished council research, Create cited answer.
node work/m4-data/m4-1/council-check.mjs a2 d7658876-39da-47c7-be80-1a3ace633876
```

First answer and every claim/quote:
```json
{
  "status": "PASS",
  "label": "a1",
  "jobId": "8ccac252-af5a-4bd7-8109-78e4539870ff",
  "checks": {
    "succeeded": true,
    "m41": true,
    "day": true,
    "time": true,
    "location": true,
    "agendas": true,
    "wordLimit": true,
    "plain": true,
    "allQuotesResolve": true
  },
  "answer": "Longmont City Council meets Tuesdays at 7pm in Council Chambers at the Civic Center, 350 Kimbark St., Longmont, CO 80501, according to its 2026 schedule. City Council meeting agendas are available at https://longmont.primegov.com/public/portal.",
  "claims": [
    {
      "text": "Longmont City Council meets Tuesdays at 7pm in Council Chambers at the Civic Center, 350 Kimbark St., Longmont, CO 80501, according to its 2026 schedule.",
      "quote": "2026 City Council Schedule\n\nTuesdays at 7pm Council Chambers Civic Center 350 Kimbark St. Longmont, CO 80501",
      "passageId": "P3",
      "citations": [
        {
          "evidenceId": "E485f00e1-f8f2-445f-85ee-c22db8b273bb",
          "start": 537,
          "end": 645,
          "passageStart": 197,
          "passageEnd": 901
        }
      ]
    },
    {
      "text": "City Council meeting agendas are available at https://longmont.primegov.com/public/portal.",
      "quote": "City Council Meeting Agendas\n\n](https://longmont.primegov.com/public/portal)",
      "passageId": "P3",
      "citations": [
        {
          "evidenceId": "E485f00e1-f8f2-445f-85ee-c22db8b273bb",
          "start": 714,
          "end": 790,
          "passageStart": 197,
          "passageEnd": 901
        }
      ]
    }
  ],
  "withheld": [],
  "reportedModel": "gpt-6.1-sol",
  "error": null
}
```

Second answer and every claim/quote:
```json
{
  "status": "PASS",
  "label": "a2",
  "jobId": "d7658876-39da-47c7-be80-1a3ace633876",
  "checks": {
    "succeeded": true,
    "m41": true,
    "day": true,
    "time": true,
    "location": true,
    "agendas": true,
    "wordLimit": true,
    "plain": true,
    "allQuotesResolve": true
  },
  "answer": "The 2026 Longmont City Council schedule lists meetings on Tuesdays at 7pm in Council Chambers at Civic Center, 350 Kimbark St., Longmont, CO 80501. City Council meeting agendas are available at https://longmont.primegov.com/public/portal.",
  "claims": [
    {
      "text": "The 2026 Longmont City Council schedule lists meetings on Tuesdays at 7pm in Council Chambers at Civic Center, 350 Kimbark St., Longmont, CO 80501.",
      "quote": "2026 City Council Schedule\n\nTuesdays at 7pm Council Chambers Civic Center 350 Kimbark St. Longmont, CO 80501",
      "passageId": "P3",
      "citations": [
        {
          "evidenceId": "E485f00e1-f8f2-445f-85ee-c22db8b273bb",
          "start": 537,
          "end": 645,
          "passageStart": 197,
          "passageEnd": 901
        }
      ]
    },
    {
      "text": "City Council meeting agendas are available at https://longmont.primegov.com/public/portal.",
      "quote": "City Council Meeting Agendas\n\n](https://longmont.primegov.com/public/portal)",
      "passageId": "P3",
      "citations": [
        {
          "evidenceId": "E485f00e1-f8f2-445f-85ee-c22db8b273bb",
          "start": 714,
          "end": 790,
          "passageStart": 197,
          "passageEnd": 901
        }
      ]
    }
  ],
  "withheld": [],
  "reportedModel": "gpt-6.1-sol",
  "error": null
}
```

Clicked every sentence's Source button in both console answers. Each opened its
original passage with the correct raw-offset quote visibly highlighted. Display
formatting maps visible characters to original UTF-16 offsets. No evidence, hash
or retained offset was changed. Pasted browser highlight observations:
```json
[
  {
    "answer": "a1",
    "claim": 1,
    "highlight": "2026 City Council Schedule\n\nTuesdays at 7pm Council Chambers Civic Center 350 Kimbark St. Longmont, CO 80501",
    "metadata": "https://longmontcolorado.gov/government/city-council-meetings/ · E485f00e1-f8f2-445f-85ee-c22db8b273bb · offsets 537–645"
  },
  {
    "answer": "a1",
    "claim": 2,
    "highlight": "City Council Meeting Agendas\n\n (https://longmont.primegov.com/public/portal)",
    "metadata": "https://longmontcolorado.gov/government/city-council-meetings/ · E485f00e1-f8f2-445f-85ee-c22db8b273bb · offsets 714–790"
  }
]
[
  {
    "answer": "a2",
    "claim": 1,
    "highlight": "2026 City Council Schedule\n\nTuesdays at 7pm Council Chambers Civic Center 350 Kimbark St. Longmont, CO 80501",
    "metadata": "https://longmontcolorado.gov/government/city-council-meetings/ · E485f00e1-f8f2-445f-85ee-c22db8b273bb · offsets 537–645"
  },
  {
    "answer": "a2",
    "claim": 2,
    "highlight": "City Council Meeting Agendas\n\n (https://longmont.primegov.com/public/portal)",
    "metadata": "https://longmontcolorado.gov/government/city-council-meetings/ · E485f00e1-f8f2-445f-85ee-c22db8b273bb · offsets 714–790"
  }
]
```

Two console screenshots:
- [Answer 1](../work/m4-data/m4-1/console-a1.jpg)
- [Answer 2](../work/m4-data/m4-1/console-a2.jpg)

Retry ledger: scratch-check module path and browser-check local variable each
needed one correction before completing their checks. A model/admission checks
passed initially. The admission unit check found the dollar-token regex included
sentence-final punctuation; one correction removed that punctuation from the
raw token. Its normalized value and the admission rule are unchanged. All five
M4.1 admission tests then passed. No rule 2 weakening.

### B — One new budget research job

Command:
```powershell
node work/m4-data/m4-1/budget-check.mjs
```
Created exactly one new M3 research job with the required question. Used the
known primary council page as a seed and ordinary bounded M3 discovery. The
retained packet did not support a budget-decision answer; the real gateway
returned no claims. An empty answer is explicitly permitted by B. This is not
a claim that the council made no decision. No factual claim was admitted.

Pasted answer, every admitted claim/quote, withheld list and provider usage:
```json
{
  "status": "PASS",
  "question": "What did the Longmont City Council decide about the 2027 budget?",
  "researchRunId": "R78c40b57-b48b-4b4e-a7c8-daaa493c27de",
  "researchStatus": "SUCCEEDED",
  "sourceCount": 1,
  "synthesisRunId": "537207a5-54ce-4e4f-8662-efc985bab461",
  "answer": "",
  "emptyReason": "No model claims passed quote, fact and name admission; the answer is empty.",
  "admitted": [],
  "withheld": [],
  "reportedModel": "gpt-6.1-sol",
  "usage": {
    "inputTokens": 2582,
    "outputTokens": 8,
    "cacheReadTokens": 0,
    "cacheWriteTokens": null,
    "reasoningTokens": 0,
    "totalTokens": 2590
  }
}
```
Initial check passed; no corrections. Next: C.

### C — Real service fixture shown in the console

Command:
```powershell
node work/m4-data/m4-1/fixture-server.mjs
```
Uses the actual createSynthesisService, durable jobs and console with a controlled
model-output fixture supplied through the existing broker dependency. No product
injection endpoint and no live provider call. Receipt explicitly says
FIXTURE_NOT_LIVE_PROVIDER. This exercises the actual admission service and UI.

Pasted fixture input/result:
```json
{
  "fixture": true,
  "input": {
    "text": "Council meets on Tuesdays at 9pm.",
    "quote": "Council meets on Tuesdays at 7pm.",
    "passageId": "P1"
  },
  "answer": "",
  "emptyReason": "No model claims passed quote, fact and name admission; the answer is empty.",
  "claims": [],
  "withheld": [
    {
      "text": "Council meets on Tuesdays at 9pm.",
      "quote": "Council meets on Tuesdays at 7pm.",
      "passageId": "P1",
      "status": "WITHHELD",
      "reason": "FACTS_NOT_IN_QUOTE",
      "missingFacts": [
        "9pm."
      ]
    }
  ]
}
```

Console clicks: Connect to the isolated fixture at 127.0.0.1:4323, select Fixture
time admission check, Inspect research. Pasted visible console text:
```text
Cited answer

Create a plain answer of at most 150 words through the approved Codex OAuth gateway. Each sentence links to its supporting quote. Claims that fail admission appear below with their reasons.

Create cited answerCancel answerExport answer JSON
SUCCEEDED · 0 words · EMPTY

No model claims passed quote, fact and name admission; the answer is empty.

Withheld claims

WITHHELD (FACTS_NOT_IN_QUOTE): Council meets on Tuesdays at 9pm.
```

[Console withholding screenshot](../work/m4-data/m4-1/console-withheld.jpg)

The first UI check found markdown display cleanup removed underscores from the
reason label. One correction keeps generated reason labels outside markdown
formatting; the actual reason FACTS_NOT_IN_QUOTE is now visibly preserved.
No admission change. Fixture server PID 65840 recorded at start on port 4323;
stopped by that PID and Get-Process=NOT_FOUND verified. Next: D.

### D — Restore main wiring and per-call path

Command and pasted exact diff:
```powershell
git diff main..m4 -- apps/server.mjs
```
```diff
diff --git a/apps/server.mjs b/apps/server.mjs
index 399ae31..bc204c1 100644
--- a/apps/server.mjs
+++ b/apps/server.mjs
@@ -73,7 +73,7 @@ export async function createHttpService({ platform, token, discovery, research,
   platform.enhancementJobs = enhancementJobs ?? previousEnhancementJobs ?? (await import('../packages/documents/enhancement-jobs.ts')).createDocumentEnhancementJobs({ platform, documentJobs: platform.documentJobs, fetchImpl: strongerFetchImpl, secretResolver: async ref => /^[A-Za-z0-9_]{1,100}$/.test(ref) ? process.env[`SIFTWING_SECRET_${ref}`] : undefined });
   const previousSynthesis = platform.synthesis, previousSynthesisJobs = platform.synthesisJobs;
   const ownsSynthesis = !synthesis && !previousSynthesis;
-  platform.synthesis = synthesis ?? previousSynthesis ?? (await import('../packages/synthesis/service.ts')).createSynthesisService({ research: platform.research, evidenceStore: platform.evidenceStore, broker: platform.broker, documentJobs: platform.documentJobs, documents: platform.documents, enhancementJobs: platform.enhancementJobs });
+  platform.synthesis = synthesis ?? previousSynthesis ?? (await import('../packages/synthesis/service.ts')).createSynthesisService({ research: platform.research, evidenceStore: platform.evidenceStore, broker: platform.broker, documentJobs: platform.documentJobs, documents: platform.documents, enhancementJobs: platform.enhancementJobs, m4: true });
   const ownsSynthesisJobs = !!synthesis || !previousSynthesisJobs;
   platform.synthesisJobs = ownsSynthesisJobs ? (await import('../packages/synthesis/jobs.ts')).createSynthesisJobs({ platform, synthesis: platform.synthesis, research: platform.research, broker: platform.broker }) : previousSynthesisJobs;
   const previousSupportJobs = platform.supportJobs;

```

Pasted synthesis_create case from apps/operations.mjs:
```javascript
    case 'synthesis_create': { const {ensureM4Route,isM4Request,m4Failure}=await import('../packages/synthesis/m4.ts');if(!isM4Request(args,platform.broker))return platform.synthesisJobs.create(args);try{return platform.synthesisJobs.create({...args,routeId:await ensureM4Route(platform,args.routeId)});}catch(error){return {ok:false,status:'FAILED',answer:'',claims:[],withheld:[],error:m4Failure(error)};} }

```

The main return platform.synthesisJobs.create(args) is used unchanged when
isM4Request is false. A controlled dispatch-only call, with no model/document
execution, demonstrates a non-gateway route reaches that return and receives
the original argument object. No legacy model or document functionality was
fixed or tested. Static comparisons also confirm the main claim schema and
main prompt are unchanged, and the server wiring differs only by m4: true.

Pasted dispatch/static comparison output:
```text
{
  "nonGatewayRouteId": "non-gateway-fixture",
  "selected": "MAIN",
  "originalArgsPreserved": true,
  "modelOrDocumentExecution": false
}
MAIN_CLAIM_SCHEMA_AND_PROMPT_UNCHANGED
    case 'synthesis_create': { const {ensureM4Route,isM4Request,m4Failure}=await import('../packages/synthesis/m4.ts');if(!isM4Request(args,platform.broker))return platform.synthesisJobs.create(args);try{return platform.synthesisJobs.create({...args,routeId:await ensureM4Route(platform,args.routeId)});}catch(error){return {ok:false,status:'FAILED',answer:'',claims:[],withheld:[],error:m4Failure(error)};} }
SERVER_SYNTHESIS_WIRING_MATCHES_MAIN_PLUS_M4_OPTION

```

Original synthesis_create description restored with one added sentence about
the default gateway route. Main malformed-output and cancellation error wording
is preserved on the non-M4 synthesis path. Initial check passed. Next: E.

### E — Same everywhere rerun once

Command:
```powershell
node work/m4-data/same-everywhere.mjs
```
Ran the existing script exactly once, unchanged, against the M4.1 server. It
creates fresh API/MCP answers, reads retained CLI/console results and compares
complete retained results across transports. Additionally compared the fresh
M4.1 CLI and console answers from A with those new API/MCP citation IDs.
All four fresh M4.1 generations cite the same evidence ID.

Pasted script output and fresh-generation comparison:
```text
{
  "status": "PASS",
  "researchRunId": "R3aaedd79-3e07-485a-b887-a59a94ea412c",
  "createdThrough": {
    "CLI": {
      "jobId": "20932f41-751c-40da-8a11-c87dc0854fa6",
      "evidenceIds": [
        "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
      ],
      "reportedModel": "gpt-6.1-sol"
    },
    "console": {
      "jobId": "734f10d9-c8b3-431b-8cfd-2aafdcbaf903",
      "evidenceIds": [
        "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
      ],
      "reportedModel": "gpt-6.1-sol"
    },
    "API": {
      "jobId": "97055528-38a9-4dc5-a133-3962d0356f01",
      "evidenceIds": [
        "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
      ],
      "reportedModel": "gpt-6.1-sol"
    },
    "MCP": {
      "jobId": "5199067a-4441-4cde-8459-4faea297b713",
      "evidenceIds": [
        "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
      ],
      "reportedModel": "gpt-6.1-sol"
    }
  },
  "sameRetainedRun": "734f10d9-c8b3-431b-8cfd-2aafdcbaf903",
  "completeResultsEqualAcross": [
    "API",
    "CLI",
    "MCP",
    "console JSON export"
  ],
  "researchChanged": false
}

{
  "CLI": {
    "jobId": "8ccac252-af5a-4bd7-8109-78e4539870ff",
    "evidenceIds": [
      "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
    ],
    "reportedModel": "gpt-6.1-sol"
  },
  "console": {
    "jobId": "d7658876-39da-47c7-be80-1a3ace633876",
    "evidenceIds": [
      "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
    ],
    "reportedModel": "gpt-6.1-sol"
  },
  "API": {
    "jobId": "97055528-38a9-4dc5-a133-3962d0356f01",
    "evidenceIds": [
      "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
    ],
    "reportedModel": "gpt-6.1-sol"
  },
  "MCP": {
    "jobId": "5199067a-4441-4cde-8459-4faea297b713",
    "evidenceIds": [
      "E485f00e1-f8f2-445f-85ee-c22db8b273bb"
    ],
    "reportedModel": "gpt-6.1-sol"
  }
}
EXIT_VERIFIED PID=19160 Get-Process=NOT_FOUND
```

MCP helper PID recorded at start and verified absent after SDK close. Initial
check passed. Next: F, final npm test and process proof.

F pre-final strictness review: the first scoped suite passed 98/98. A concrete
rule-2 check then exposed two tokenization holes: a negative dollar sign could
be dropped, and the first alphabetic word was exempt even when a number was the
actual first word. One regression case in the existing M4 synthesis test file
demonstrated both incorrectly admitted. One correction preserves numeric signs
and counts numeric first words before applying the name exemption. This tightens
rule 2; it does not loosen it. Six focused admission tests now pass.

Reapplied the final admission code to all four retained real M4.1 responses from
A/E without new gateway calls. Every original claim still passes, with identical
answer text and citation IDs. Pasted narrow recheck:
```json
[
  {
    "name": "answer-a1",
    "retainedClaimsStillAdmitted": true,
    "claims": 2,
    "wordCount": 33
  },
  {
    "name": "answer-a2",
    "retainedClaimsStillAdmitted": true,
    "claims": 2,
    "wordCount": 32
  },
  {
    "name": "API",
    "retainedClaimsStillAdmitted": true,
    "claims": 2,
    "wordCount": 33
  },
  {
    "name": "MCP",
    "retainedClaimsStillAdmitted": true,
    "claims": 2,
    "wordCount": 28
  }
]
```
No further review loops. Final suite is rerun because this concrete rule-2 fix
changed code after the earlier successful suite.

### F — Final scoped suite and process proof

Updated the three existing M4 test files in place. No new test files, no M3 test
removals, and no package.json test-scope changes. Final scope check confirms
only the README current-milestone paragraph, the CLI M4 section and this appended
M4.1 acceptance section changed as documentation. Earlier acceptance content is
unchanged.

Command (temporary environment applies only to this check):
```powershell
$env:TEMP = (Resolve-Path work/m4-data/m4-1).Path + "\test-temp"
$env:TMP = $env:TEMP
$env:SIFTWING_PROCESS_LEDGER = (Get-Location).Path + "\work\m4-processes.txt"
$env:NODE_OPTIONS = "--import=file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/work/m4-data/process-ledger.mjs"
npm test
# Get-Process checks every newly recorded PID after the suite exits.
```

Pasted final output on 74126d6:
```text

> siftwing@0.1.0-dev.2 test
> node --test tests/check.test.mjs tests/cli-commands.test.mjs tests/collections.test.ts tests/config-loader.test.mjs tests/config-runtime.test.mjs tests/console-evidence.test.mjs tests/discovery-records.test.mjs tests/discovery-service.test.mjs tests/discovery-sitemap.test.mjs tests/discovery.test.ts tests/download-budget.test.mjs tests/evidence.test.ts tests/extraction-landmark.test.mjs tests/extraction-schema.test.mjs tests/integration.test.mjs tests/m3-cancel.test.mjs tests/m3-limits.test.mjs tests/m3-page-kinds.test.mjs tests/mcp-names.test.mjs tests/platform.test.mjs tests/primegov-acquisition.test.mjs tests/research-budgets.test.mjs tests/research-lifecycle.test.mjs tests/research-outcomes.test.mjs tests/research-passages.test.mjs tests/research-records-canonical.test.mjs tests/research-records-intent.test.mjs tests/research-records.test.mjs tests/research-transports.test.mjs tests/research.test.mjs tests/transports.test.mjs tests/m4-synthesis.test.mjs tests/m4-cancel.test.mjs tests/m4-failures.test.mjs

(node:42896) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (0.7598ms)
✔ public-tree scanner detects private keys but permits credential references (0.5747ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (238.1357ms)
✔ version is local and help advertises every required product CLI verb (758.1223ms)
✔ serve starts the owned authenticated service and mcp uses that same live service (1724.7442ms)
✔ product CLI verbs dispatch exact JSON to existing authenticated operations (3171.5433ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (34.6525ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (40.2998ms)
✔ retained search locates passages using original Unicode character offsets (23.2139ms)
✔ explicit bounded TOML policies normalize without defaults, leaking path/content or mutating configuration (151.348ms)
✔ startup TOML policy reaches shared service consumers and changes only after restart (687.6291ms)
✔ opening a matched retained source requests its original passage offset (4.1228ms)
✔ records search uses actual configured catalog and strict bounded POST, retains native provenance and downloads only selected IDs under robots (116.9933ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (81.053ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (87.619ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (58.4062ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (354.1261ms)
✔ robots named agent rules block acquisition without fetching disallowed source (84.5333ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (57.1059ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (115.9168ms)
✔ explicit schema completion uses the shared broker and rejects controls before acquisition (201.5999ms)
✔ PDF acquisition retains original bytes for document processing without treating binary content as source passages (51.3072ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (68.1758ms)
✔ caller schema extraction shares strict operation validation and retained evidence without network (66.0253ms)
✔ failed general discovery hands explicit Longmont intent to bounded retained sitemap candidates (113.5015ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.545ms)
✔ explicit attachment bytes are guarded, cache-checked and durably propagated through ordinary/native research (362.8124ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (43.6729ms)
✔ evidence get and page detect modified extracted text without matching stored hash (83.693ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (78.1074ms)
✔ primary landmark retains conditional introduction beside a larger article and table (25.1379ms)
✔ deterministic schema fields require locally valid types and unique exact retained leaf bindings (50.2563ms)
✔ explicit schema completion preserves deterministic fields and bounds protocol repair, grounding and settlement (27.7662ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (1394.6677ms)
{"via":"API","status":"CANCELLED","elapsedMs":1399,"lateResultChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":1434,"lateResultChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":1409,"lateResultChanged":false}
✔ M3-6 research_cancel is shared, bounded, terminal and rejects late search results (5261.4221ms)
{
  "status": "SUCCEEDED",
  "gaps": [
    {
      "url": "https://fixture.example/redirect",
      "code": "SSRF_DENIED"
    },
    {
      "url": "https://fixture.example/big",
      "code": "BODY_LIMIT"
    },
    {
      "url": "https://fixture.example/slow",
      "code": "TIMEOUT"
    }
  ],
  "budget": {
    "deadlineMs": 15000,
    "requestTimeoutMs": 7000,
    "requestBudgetScope": "logical searches and source fetches; robots checks and bounded redirects are additional requests",
    "maxDownloadBytes": 1024,
    "maxSearches": 1,
    "maxFetches": 3,
    "searchesUsed": 1,
    "fetchesUsed": 3,
    "remainingMs": 7897
  },
  "privateTargetRequested": false,
  "streamClosed": true,
  "sentBytes": 1536
}
✔ M3-11 private redirects, streaming byte limits and timeouts are recorded in a bounded research result (7361.3392ms)
{
  "status": "SUCCEEDED",
  "gaps": [
    {
      "url": "https://fixture.example/blocked",
      "code": "HTTP_403"
    },
    {
      "url": "https://fixture.example/empty",
      "code": "EMPTY_PAGE"
    },
    {
      "url": "https://fixture.example/shell",
      "code": "JAVASCRIPT_SHELL"
    }
  ],
  "retainedSources": [
    {
      "url": "https://fixture.example/empty",
      "completeness": "partial"
    },
    {
      "url": "https://fixture.example/shell",
      "completeness": "partial"
    },
    {
      "url": "https://fixture.example/readable",
      "completeness": "full"
    }
  ]
}
✔ M3-4 names HTTP 403, empty 200 and JS shell while continuing to retain readable evidence (304.8419ms)
{"via":"API","status":"CANCELLED","elapsedMs":7,"lateResultChanged":false,"researchChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":326,"lateResultChanged":false,"researchChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":25,"lateResultChanged":false,"researchChanged":false}
✔ M4 cancel is terminal within 5 seconds through API CLI MCP; late output cannot change it (1557.393ms)
{"case":"down","status":"FAILED","failure":"GATEWAY_UNAVAILABLE","researchChanged":false,"dispatched":1}
{"case":"401","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","researchChanged":false,"dispatched":1}
{"case":"budget","status":"FAILED","failure":"PROMPT_BUDGET","researchChanged":false,"dispatched":0}
{"case":"malformed","status":"FAILED","failure":"MALFORMED_MODEL_OUTPUT","researchChanged":false,"dispatched":2}
{"case":"timeout","status":"TIMED-OUT","failure":"TIMEOUT","researchChanged":false,"dispatched":1}
{"case":"401 during first route registration","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","crashed":false}
✔ M4 gateway down, 401, prompt budget, malformed output and timeout are named and preserve M3 (268.7018ms)
✔ M4.1 admits a plain sentence with an exact quote and withholds failed rules (12.4438ms)
ℹ {"answer":"The Council meets on Tuesdays at 7pm.","quote":"Council 😊 meets on Tuesdays at 7pm.","withheld":[{"text":"The Council meets on Tuesdays at 9pm.","quote":"Council 😊 meets on Tuesdays at 7pm.","passageId":"P1","status":"WITHHELD","reason":"FACTS_NOT_IN_QUOTE","missingFacts":["9pm."]},{"text":"Agendas are published online.","quote":"Agendas are published online.","passageId":"unknown","status":"WITHHELD","reason":"QUOTE_NOT_FOUND"},{"text":"Agendas are published online.","quote":"Agendas are published online.","status":"WITHHELD","reason":"NO_CITATION"}]}
✔ M4.1 all-withheld output is empty with an explicit reason (1.5853ms)
✔ M4.1 does not shorten a claim to evade the 150-word answer limit (2.017ms)
✔ M4.1 uses the specified normalization for times dates and dollar amounts (2.9115ms)
✔ M4.1 checks capitalized names against quote source title and question (1.5686ms)
✔ M4.1 preserves numeric signs and checks a capitalized name after a numeric first word (1.4955ms)
ℹ {"signedAmount":"FACTS_NOT_IN_QUOTE","nameAfterYear":"NAMES_NOT_IN_CONTEXT"}
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (412.0231ms)
✔ prefixed direct search cancellation reaches actual fixture work through HTTP and stdio (580.171ms)
✔ documented extract/research/status/cancel verbs dispatch their shared operations without native work (63.8721ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (988.2332ms)
✔ Actor registry is persistent across restart (55.6132ms)
✔ Actor run refuses changed source revision (61.7336ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (19.907ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (2907.9252ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (1096.198ms)
✔ abort and timeout stop live Actor and its child without late writes (4589.0751ms)
✔ schedule fires once and webhook outbox retries after restart (519.2795ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (1027.1843ms)
✔ real Apify Actor persists dataset, records and task after restart (476.442ms)
✔ PrimeGov schedule records retain bytes, explicit dates and document relationships; empty and malformed are distinct (92.3319ms)
✔ PrimeGov portal HTML stays partial even when menu and form text are long (83.5857ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (61.8465ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (72.9167ms)
✔ research refuses requirement support referencing absent retained evidence (40.6796ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (140.5932ms)
✔ research active deadline budget persists across pause and resume (3056.2287ms)
✔ direct Platform close physically interrupts active research before closing its shared database (48.079ms)
✔ generic year-end document relation persists from the current parent when download exceeds the bound (82.3918ms)
✔ generic collector follows ordinary documents without specializing page headings into legal searches (76.996ms)
✔ document follow-through uses remaining allowance and traverses generic portal attachment links (173.7204ms)
✔ partial sitemap discovery stays PARTIAL even when the acquired page satisfies its requirement (46.1508ms)
✔ attachment discovery uses the exact new acquisition rather than an older same-URL record (67.7953ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (48.5462ms)
✔ partial source matching all requirements remains PARTIAL (45.2551ms)
✔ repeated failing discovery does not evade the physical search-call budget (42.5712ms)
✔ explicit seed source is acquired before ranked alternatives consume the fetch budget (46.6114ms)
✔ requirement tracks preserve explicit question context for municipal discovery (2.1177ms)
✔ research passage offsets match retained source after trimming whitespace (1.7067ms)
✔ research uses generic planning unless legal mode is explicitly requested (2.027ms)
✔ bounded passages retain complete Markdown destinations and do not clip links at the character budget (2.0882ms)
✔ paragraph context preserves conditional openings and later authority facts within existing bounds (0.4548ms)
✔ collector-canonical native URL resolves only its pinned record identity and preserves the native download route (3.3281ms)
✔ meeting and agenda discovery does not become a proceedings-only records search (3.1311ms)
✔ bounded research selects catalogue-confirmed native records, retains PDF/provenance offline and preserves failed discovery gaps (146.5377ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (125.278ms)
✔ HTTP research controls share durable runs and return honest partial packets (64.7205ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (105.8103ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (55.6861ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (79.7697ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (140.2921ms)
✔ generic default question preserves late named subject within the query character allowance (2.2548ms)
✔ generic research query preserves custom requirement after a long question and unrelated context (1.1643ms)
✔ research surface tokens prevent substring navigation from consuming the only acquisition (60.4708ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (51.8076ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (464.7093ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (1273.4807ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (64.2783ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (46.9142ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (490.7706ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (656.9474ms)
ℹ tests 99
ℹ suites 0
ℹ pass 99
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 12234.7946
NPM_TEST_EXIT=0 DURATION_MS=12676

```

Every M4.1 standalone server was started with a recorded PID and port:
38180 and replacement 55680 on port 4321, fixture 65840 on port 4323. Each was
stopped only by its recorded PID and Get-Process returned not found. MCP helper
19160 was recorded and verified gone. Both suite runs recorded their own
listeners and stdio helpers; every newly recorded PID was verified absent.
The ledger remains work/m4-processes.txt. No gateway service was stopped or changed.

Final required process-list command:
```powershell
$remaining = @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq "node.exe" -and $_.CommandLine -match "apps[\\/]server\.mjs" } | Select-Object ProcessId,CommandLine)
ConvertTo-Json -InputObject $remaining
```
Pasted output:
```json
[]
```

Scratch after all services/tests exited:
```json
{"path":"work/m4-data","files":410,"bytes":9476509,"MiB":9.038}
```

All six pass lines complete. Rule 2 was preserved and the demonstrated sign/
first-word holes were tightened. No question-specific model instructions.
Active execution observed from 04:04:23 to 04:42:35 UTC, about 38 minutes;
within the 90-minute total and 30-minute no-progress limits. No defect needed
more than one corrective attempt. No pushes, subagents, package builds, extra
model routes or old-spec document reads. No further work remains in this slice.
