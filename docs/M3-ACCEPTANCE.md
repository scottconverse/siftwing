# M3 acceptance

Only Siftwing-M3-Spec-2026-10-12.md governs this work.

Started: 2026-10-13T00:08:51Z. Total active budget: 6 hours. Per row: 45 minutes. No progress: 30 minutes. Initial failure plus two corrective attempts per defect. No agents.

Branch: m3 from wip-2026-10-12-stop (dd4f530).

| Row | Status |
|---|---|
| M3-2 | PASS |
| M3-6 | PASS |
| M3-7 | NOT STARTED |
| M3-5 | NOT STARTED |
| M3-3 | NOT STARTED |
| M3-4 | NOT STARTED |
| M3-8 | NOT STARTED |
| M3-9 | NOT STARTED |
| M3-10 | NOT STARTED |
| M3-11 | NOT STARTED |
| M3-12 | NOT STARTED |
| M3-1 | NOT STARTED |

## M3-2 — PASS

One metadata correction: expose the existing acquisition extraction method in research sources. Initial council-only question returned one retained source and a robots gap; the broader question below returned three sources. No new tests or reconstruction of the previously verified baseline.

Environment for CLI commands (PowerShell, repo root):
```powershell
$env:SIFTWING_DATA_DIR = Join-Path (Get-Location) "work/m3-data"
$env:SIFTWING_URL = "http://127.0.0.1:4318"
# Server in another shell with the same data directory:
$env:SIFTWING_PORT = "4318"
node apps/server.mjs
# CLI:
node apps/cli.mjs research '{"question":"Longmont city services library recreation council","maxSearches":2,"maxFetches":6}'
node apps/cli.mjs jobs '{"runId":"R35e40608-ef83-4b50-a45b-e2dad15d5cac"}'
node apps/cli.mjs research_result '{"runId":"R35e40608-ef83-4b50-a45b-e2dad15d5cac"}'
```

Actual result output (source fields projected without modification):
```json
{
  "runId": "R35e40608-ef83-4b50-a45b-e2dad15d5cac",
  "executionStatus": "SUCCEEDED",
  "outcome": "PARTIAL",
  "sources": [
    {
      "url": "https://longmontcolorado.gov/recreation-services/",
      "title": "Recreation Services - City of Longmont",
      "retrievedAt": "2026-10-13T00:11:15.654Z",
      "bytesHash": "547a0ae6360163a96ac153d0b41e1877b8a20614173a7a0a38f68ab43587cc0a",
      "textHash": "536416c31d17f9fea5487c50c07fbf1da7bc66aa1463337d101d653e866a161d",
      "extractionMethod": "main-landmark",
      "completeness": "full",
      "evidenceId": "Ecf1abd43-a796-4445-819e-3abe42ba0cf4"
    },
    {
      "url": "https://longmontcolorado.gov/recreation-services/locations/recreation-centers/",
      "title": "Recreation Centers - City of Longmont",
      "retrievedAt": "2026-10-13T00:11:16.549Z",
      "bytesHash": "6d3fd15ef3ae11f1560c96fd102bad190626ad752b6cf612e73d281677ccd734",
      "textHash": "ec9a9866675ab23354001d371606d7c5aab1479abbf32613d891c3f4978d259d",
      "extractionMethod": "main-landmark",
      "completeness": "full",
      "evidenceId": "Ee3dea774-d815-41d6-8e54-8e592b6b649b"
    },
    {
      "url": "https://longmontcolorado.gov/recreation-services/community-events/",
      "title": "Community Events - City of Longmont",
      "retrievedAt": "2026-10-13T00:11:17.553Z",
      "bytesHash": "c90a8234f6c6884d8c2ead8d6f483de4386e0da00a4a03d92f2d75c20ff25bbd",
      "textHash": "e9c14ea2426423676f4d0b6660b60ce82013d414846ffd3c2b697cc0914c28b5",
      "extractionMethod": "main-landmark",
      "completeness": "full",
      "evidenceId": "Eca7f8dd6-3a19-46f9-97d7-b125afed7eb9"
    }
  ]
}
```

## M3-6 — PASS

Added canonical research_cancel to the shared operation registry; CLI and MCP inherit it. Console Cancel research calls it. Existing research cancellation now records CANCELLED. Existing abort-signal checks reject late search/fetch completion. No copied upstream files.

Command: `node --test tests/m3-cancel.test.mjs`. One row-specific test exercises real HTTP, CLI and cli mcp with a deliberately late discovery reply. Initial test interval was shorter than CLI startup; corrected once to keep the job running before cancellation.

```text
{"via":"API","status":"CANCELLED","elapsedMs":1401,"lateResultChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":1435,"lateResultChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":1418,"lateResultChanged":false}
✔ M3-6 research_cancel is shared, bounded, terminal and rejects late search results (4788.418ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5153.3649

```

Actual console clicks: open http://127.0.0.1:4318, enter the local token, Connect, enter “Longmont public library hours and recreation classes” in Research question, Start research, Cancel research. Observed output:
```text
RUNNING · collection outcome pending · searches 0/6 · fetches 0/10
CANCELLED · collection outcome FAILED · searches 0/6 · fetches 0/10 · Research cancelled
```
