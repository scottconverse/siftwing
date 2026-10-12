# Browser jobs through shared interfaces

The unpublished integration draft adds `browser_catalog`, `browser_create`, `browser_get`, `browser_list`, `browser_result` and `browser_cancel` to the shared operation registry. HTTP, CLI and MCP use the same schemas and controllers. MCP names are `siftwing_browser_*`; `siftwing_cancel` also dispatches browser jobs to their owned cancellation controller. The Python SDK can use its generic `call` method.

Set `SIFTWING_BROWSER_EXECUTABLE` for the Siftwing service process to an explicitly chosen Chromium executable. This is server configuration; clients cannot supply executable paths, profiles, cookies or launch flags. Startup and catalog inspection perform no browser launch. Nothing changes the user browser, local model residency or global defaults.

Example CLI request against an authenticated running service:

```powershell
node apps/cli.mjs browser_create '{"url":"https://example.com/","timeoutMs":20000,"maxRequests":40,"maxTotalBytes":10000000,"maxResponseBytes":2000000}'
node apps/cli.mjs browser_get '{"runId":"RETURNED-JOB-ID"}'
node apps/cli.mjs browser_result '{"runId":"RETURNED-JOB-ID"}'
```

Each job retains its INPUT and OUTPUT using the existing Platform storage. Completed renders are SUCCEEDED/PARTIAL. Original HTTP response evidence remains separate from the rendered DOM. Cancellation/close wait for owned renderer settlement. Interrupted runs are quarantined and never rerender automatically; a retained output cannot turn an interrupted run into confirmed success.

The console has explicit configuration, start, list, inspect and cancel controls. Its script uses the existing authenticated operation helper and `textContent` for receipts. Subsequent actual console inspection listed and displayed a real cancelled Chromium job, documented in BROWSER-CANCEL-CONSOLE-MILESTONE.md. Starting and successfully completing a render from the console remains unqualified.

## Focused boundary verification

`tests/browser-transports.test.mjs` passed once after correcting the test's operation name from the nonexistent `status_projection` to the existing `status_read`: 1 passed, 0 failed/cancelled/skipped, test383.5474ms, total735.7862ms. It used the actual HTTP service and MCP SDK client with an injected waiting renderer: extra executable arguments rejected before dispatch, browser status projection, MCP generic cancellation awaited fixture settlement, failure results withheld evidence, and the console script was served. Both service and Platform closed.

This transport fixture launched no Chromium, acquired no public source, and called no model or OCR. Actual native rendering is separately documented in BROWSER-NATIVE-MILESTONE.md; that direct-render receipt is not a successful HTTP/MCP browser-job receipt. No aggregate suite was rerun.
