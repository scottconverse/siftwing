# Siftwing Python SDK

Application release: **dev57**; SDK package version remains independently versioned. See the [documentation index](../../docs/README.md) and [dev57 release notes](../../docs/releases/0.1.0-dev.57.md), including the owner-skipped clean-Windows verification.

This synchronous, standard-library client calls an existing Siftwing HTTP service. It does not start a daemon, maintain a second job store, load models, retry requests, or run background threads. Job records and retained evidence belong to the shared service.

Requires Python 3.10 or later. Package version `0.1.0.dev2`. It works with the current development server; each operation it calls is listed in the [operation reference](../../docs/reference/OPERATIONS.md). License: AGPL-3.0-only. Adapted from Wigolo's actual Python client and error transport; see `source-origins.json`.

## Install and connect

From the repository root:

```powershell
python -m pip install ./sdks/python
$env:SIFTWING_BASE_URL = 'http://127.0.0.1:4310'
$env:SIFTWING_TOKEN_FILE = (Resolve-Path '.siftwing/api-token').Path
```

Start Siftwing separately using the root README. Token values stay in the environment or token file; never paste them into source code. Alternatively set `SIFTWING_TOKEN` in the process environment. Explicit `token` wins, then explicit `token_file`, then environment token, then environment token-file reference. Explicit credentials should not be printed or committed. The SDK does not log headers, bodies, credentials or raw error responses.

```python
from siftwing import Client

with Client() as client:
    print(client.health())
    tools = client.list_tools()
    listings = client.search("Longmont public meeting records", max_results=5)
    # Listings and snippets are discovery signals, not acquired source evidence.
    job = client.research(
        "What action did the council take?",
        requirements=["Recorded vote and official disposition"],
        max_searches=2, max_fetches=4, deadline_ms=30000,
    )
    run_id = job["id"]
    print(client.job_status(run_id))
    # Inspect status again later; the create call returns a durable job immediately.
    packet = client.result(run_id)
    print(packet)
    # Client result preserves PARTIAL/FAILED, gaps and heuristic support labels.
```

## Shared operation contract

Every advertised server operation is callable with `client.call(name, arguments, timeout=...)`. Arguments use the server's original camelCase schema; inspect `client.list_tools()` for the current catalog. This remains available for Actor/task/schedule/webhook operations and newly added model/document tools without an SDK release.

The integrated research workflow uses `ask_create` with an explicit frozen route. It returns a durable question job; use `ask_get`, `ask_result`, `ask_cancel` and `ask_export` for that job. The convenience `result()` method above remains specific to standalone research packets.

```python
job = client.call("ask_create", {
    "question": "What do the retained official sources establish?",
    "routeId": "YOUR_EXISTING_FROZEN_ROUTE_ID",
    "maxSearches": 2, "maxFetches": 4, "deadlineMs": 120000,
    "maxDocuments": 2, "maxPages": 3, "ocr": False,
    "maxTokens": 800,
})
print(client.call("ask_get", {"runId": job["id"]}))
# Once terminal, read the answer or PARTIAL evidence brief:
answer = client.call("ask_result", {"runId": job["id"]})
monitor = client.call("status_read", {"limit": 20})
```

Setting `ocr` explicitly to true permits bounded CPU document processing. It does not approve uncertain OCR. Routes never select/load/swap a model implicitly, and incomplete evidence remains PARTIAL. Client request timeout is distinct from the server's overall workflow deadline.

```python
actor = client.call("actor_create", {
    "name": "Collector", "entrypoint": "collector.mjs"
})
run = client.call("actor_run", {"actorId": actor["id"], "input": {"text": "sample"}})
print(client.job_status(run["id"]))
# This explicitly requests server cancellation; closing a Python client does not cancel a job.
client.cancel(run["id"])
```

Convenience methods preserve the same data without reinterpreting it:

| Python helper | Shared operation |
| --- | --- |
| `search(query=None, cursor=None, category=None, max_results=None, engines=None, force_refresh=None)` | `web_search` |
| `fetch(url, max_chars=None, force_refresh=None)` | `web_fetch` |
| `extract(evidence_id=None, url=None, mode=None, schema=None, route_id=None, max_tokens=None, timeout_ms=None, max_prompt_chars=None, max_source_chars=None, max_repairs=None, max_chars=None, force_refresh=None)` | `document_extract` |
| `research(question, requirements=None, seed_urls=None, max_searches=None, max_fetches=None, deadline_ms=None)` | `research_create` |
| `list_jobs()` / `job_status(run_id)` / `cancel(run_id)` | `runs_list` / `run_get` / `run_abort` |
| `pause(run_id)` / `resume(run_id)` / `result(run_id)` / `export(run_id, format="json")` | Research pause/resume/result/export |
| `create_collection(name, evidence_ids=None, pinned=None)` / `get_collection(collection_id)` / `list_collections()` | Collection create/get/list |
| `add_to_collection(collection_id, evidence_ids)` / `pin_collection(collection_id, pinned)` / `export_collection(collection_id, format="json")` | Collection add/pin/export |
| `evidence_page(evidence_id, offset=None, size=None)` / `evidence_search(query, limit=None, collection_id=None)` | Retained evidence passage/search |

All optional arguments after the first required parameter are keyword-only except `pinned` and the required evidence list. Every helper accepts `timeout=` seconds. Collection/evidence exports read retained sources offline; search/fetch/research may use the network through server policy. Structured extraction is deterministic by default; schema mode permits optional explicit model completion through the existing broker. Extraction does not imply OCR or research synthesis.

```python
collection = client.create_collection("Meeting sources", evidence_ids=packet["evidenceIds"])
print(client.export_collection(collection["id"], format="markdown"))
```

## Safety and errors

Retained claim assessments and offline answer admission use the existing generic operation client:

```python
assessment = client.call("support_result", {"runId": assessment_run_id})
answer = client.call("support_answer", {
    "synthesisRunId": synthesis_run_id,
    "assessmentRunIds": [assessment_run_id],
})
print(answer["answer"])  # None when all claims are withheld
print(answer["withheld"])
```

These reads make no new model call. Admission checks current retained evidence/reviews and remains PARTIAL, with uncertified model judgments. Starting a separate `support_create` operation requires an explicit frozen route, reviewed passage scope and bounded limits; it does invoke the selected provider. Consult the live operation catalog for that schema. This example documents the existing generic transport and is not a new Python end-to-end qualification.

- Default response cap is 8 MiB, configurable using `max_response_bytes` up to 64 MiB. Requests cannot exceed the server's 1 MiB cap.
- Default timeout is 60 seconds **per connect/read inactivity**, not a total wall-clock deadline. A slowly streaming peer can exceed that wall-clock time. Research's `deadline_ms` separately bounds server work; a socket timeout does not prove server cancellation. Use `cancel(run_id)` and inspect its result.
- Redirects are refused, including redirects to the same origin. Loopback calls bypass ambient HTTP proxies. Remote bearer-authenticated connections require HTTPS.
- Base URLs must be HTTP(S) origins without embedded credentials, path, query or fragment. The default is `http://127.0.0.1:4310`.
- `SiftwingAPIError` contains `status`, bounded `code`, and `retry_after` when present. Its message does not include raw provider/server bodies. `SiftwingConnectionError` covers transport, malformed JSON/protocol and response-cap failures. Caller `ValueError` covers invalid local configuration/operation parameters.
- No automatic retries, daemon startup, paid fallback, local caching or pseudo-cancellation threads. Pausing/cancelling are actual shared API calls.

Tests: `node --test tests/python-sdk.test.mjs` from repository root, with Python on PATH. Tests use loopback fixture search and real retained evidence/collection service calls. They do not demonstrate live public-web search quality, start OCR or load models.

Caller-schema extraction accepts `schema=` with an object JSON Schema. The server validates before acquisition and withholds fields without unique exact retained-text bindings. Optional `route_id=` requests completion of missing fields through that existing frozen route; no provider/model is chosen or loaded automatically. Already admitted deterministic fields cannot be overwritten. Model values must validate locally without coercion and bind inside the retained-text prefix actually supplied. Exact value presence does not certify semantic correctness.

```python
fields = client.extract(
    evidence_id="YOUR_RETAINED_EVIDENCE_ID",
    schema={"type": "object", "properties": {"name": {"type": "string"}},
            "required": ["name"], "additionalProperties": False},
    route_id="YOUR_EXISTING_FROZEN_ROUTE_ID",
    max_tokens=800, timeout_ms=60000, max_repairs=0,
    timeout=70,
)
print(fields["status"], fields["data"], fields.get("attempts", []))
```

The default `max_repairs=1` permits at most one format/type repair after the first call, sharing the same overall `timeout_ms`; `max_repairs=0` permits at most one call. Missing or ungrounded values, provider failures, abort and timeout do not trigger retry. A deterministic COMPLETE result needs zero model calls. Defaults:800 tokens,60000ms,30000 prompt characters,12000 source characters. Maximums:8192 tokens,150000ms,100000 prompt characters,12000 source characters,one repair. Choose the separate SDK socket `timeout=` to allow the server deadline. Attempts retain broker receipts and route/source-prefix identity; provider usage may apply. This example documents the implemented helper mapping, not a new Python end-to-end qualification. See `docs/SCHEMA-EXTRACTION-MILESTONE.md` for the bounded schema subset and current evidence.
