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
| M4-8 Scoped suite | NOT STARTED |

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
