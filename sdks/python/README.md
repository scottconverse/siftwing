# Siftwing Python SDK

This synchronous, standard-library client calls an existing Siftwing HTTP service. It does not start a daemon, maintain a second job store, load models, retry requests, or run background threads. Job records and retained evidence belong to the shared service.

Requires Python 3.10 or later. Package version `0.1.0.dev2` is the Python packaging form of server version `0.1.0-dev.2`. License: AGPL-3.0-only. Adapted from Wigolo's actual Python client and error transport; see `source-origins.json`.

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
| `extract(evidence_id=None, url=None, mode=None, max_chars=None, force_refresh=None)` | `document_extract` |
| `research(question, requirements=None, seed_urls=None, max_searches=None, max_fetches=None, deadline_ms=None)` | `research_create` |
| `list_jobs()` / `job_status(run_id)` / `cancel(run_id)` | `runs_list` / `run_get` / `run_abort` |
| `pause(run_id)` / `resume(run_id)` / `result(run_id)` / `export(run_id, format="json")` | Research pause/resume/result/export |
| `create_collection(name, evidence_ids=None, pinned=None)` / `get_collection(collection_id)` / `list_collections()` | Collection create/get/list |
| `add_to_collection(collection_id, evidence_ids)` / `pin_collection(collection_id, pinned)` / `export_collection(collection_id, format="json")` | Collection add/pin/export |
| `evidence_page(evidence_id, offset=None, size=None)` / `evidence_search(query, limit=None, collection_id=None)` | Retained evidence passage/search |

All optional arguments after the first required parameter are keyword-only except `pinned` and the required evidence list. Every helper accepts `timeout=` seconds. Collection/evidence exports read retained sources offline; search/fetch/research may use the network through server policy. Structured extraction is deterministic, and does not imply OCR or AI synthesis.

```python
collection = client.create_collection("Meeting sources", evidence_ids=packet["evidenceIds"])
print(client.export_collection(collection["id"], format="markdown"))
```

## Safety and errors

- Default response cap is 8 MiB, configurable using `max_response_bytes` up to 64 MiB. Requests cannot exceed the server's 1 MiB cap.
- Default timeout is 60 seconds **per connect/read inactivity**, not a total wall-clock deadline. A slowly streaming peer can exceed that wall-clock time. Research's `deadline_ms` separately bounds server work; a socket timeout does not prove server cancellation. Use `cancel(run_id)` and inspect its result.
- Redirects are refused, including redirects to the same origin. Loopback calls bypass ambient HTTP proxies. Remote bearer-authenticated connections require HTTPS.
- Base URLs must be HTTP(S) origins without embedded credentials, path, query or fragment. The default is `http://127.0.0.1:4310`.
- `SiftwingAPIError` contains `status`, bounded `code`, and `retry_after` when present. Its message does not include raw provider/server bodies. `SiftwingConnectionError` covers transport, malformed JSON/protocol and response-cap failures. Caller `ValueError` covers invalid local configuration/operation parameters.
- No automatic retries, daemon startup, paid fallback, local caching or pseudo-cancellation threads. Pausing/cancelling are actual shared API calls.

Tests: `node --test tests/python-sdk.test.mjs` from repository root, with Python on PATH. Tests use loopback fixture search and real retained evidence/collection service calls. They do not demonstrate live public-web search quality, start OCR or load models.
