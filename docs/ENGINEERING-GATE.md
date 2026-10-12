# First native engineering gate

11 October 2026 · Development slice `0.1.0-dev.1` · Windows / Node v24.21.0

## Result

The first **supported native Actor slice** passed the controlled execution, persistence, lifecycle, scheduling, webhook, and evidence checks below. This does not certify all Apify Actors, the container backend, or the complete Siftwing research product.

The three subagents implemented separate platform, evidence/discovery, and transport slices. Root reviewed their interfaces, added a cross-service evidence test and public-tree checks, exercised the console, and ran the complete integrated suite.

## Source-first implementation

- Crawlee Cloud: imported Actor/run/schedule/webhook schemas and webhook template; its Docker/PostgreSQL backend does not provide native Windows execution, so a native process/SQLite adapter was required.
- Wagalo: adapted actual HMAC cursor, paging/evidence/storage patterns, and MCP session lifecycle.
- Wigolo: imported actual reciprocal-rank-fusion code and exercised it through the discovery adapter.
- Official Apify SDK: actual Actor input, dataset append, and key-value output, not mocked execution.

See `third-party/imports.json` and retained licenses. The public repository starts with fresh history and selected imports; private repository history and runtime data are excluded.

## Observed gate checks

| Check | Evidence |
|---|---|
| Console → actual Actor | Browser registered collector.mjs, fetched the local console source, showed SUCCEEDED and a retained evidence ID. |
| Persistent results | SDK dataset and OUTPUT key-value record passed process tests; browser displayed INPUT/OUTPUT records. Completed browser run remained after service restart. |
| Abort | Browser displayed ABORTED. Native process tests first confirm parent and spawned child are live, then verify both PIDs disappear within the ten-second fixture deadline. |
| Timeout | Live Actor/child termination and no late output pass the native test. |
| Forced supervisor death | IPC guardian stops the Actor subtree; process-liveness and frozen-heartbeat checks pass; restart marks running work interrupted/failed. |
| Schedule | Due dispatch, disabled state across restart, explicit overlap skip, and atomic queued dispatch recovery pass deterministic-clock tests. Browser created and disabled a schedule. |
| Webhook | Controlled receiver first returns an error; after restart the same delivery ID retries successfully. At-least-once behavior is intentional. |
| Evidence bridge | Actor acquired actual HTTP bytes; retained raw/text hashes and pages survive source shutdown and service restart. Text/raw corruption and signed cursor failures are tested. |
| Program/agent access | Actual SDK MCP initialization/list/call over HTTP and stdio, CLI, and shared HTTP operations pass integration tests. |

## Exact final verification

Command executed from repository root with normal Windows process/network permissions:

```text
npm test *> docs/full-suite.txt; $suiteStatus = $LASTEXITCODE; Get-Content docs/full-suite.txt; exit $suiteStatus
```

Underlying npm command: `node --test tests/*.test.*`. Complete output: [full-suite.txt](full-suite.txt).

```text
ℹ tests 23
ℹ suites 0
ℹ pass 23
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 32502.3751
```

The suite reports this warning, without suppressing it:

```text
(node:52760) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
```

The warning concerns the development syntax checker's Node type-stripping API. Native TypeScript execution and the behavior tests passed. Pinning Node 24 and retaining the syntax tests makes that development-tool dependency explicit.

Other commands:

- `npm run check`: public-tree credential-pattern scan and JS/native-TS syntax validation passed. This pattern scan supplements manual source/configuration review; it is not a guarantee against every possible secret format.
- `npm audit --omit=dev --json`: final audit reported zero vulnerabilities. Initial SDK 1.30.0 and transitive basic-ftp findings were addressed with SDK 1.32.1 and a basic-ftp 6.2.3 override. The Actor and MCP tests passed with the patched lockfile. FTP/proxy behavior beyond this supported local slice was not certified.
- Post-restart authenticated health: version 0.1.0-dev.1, 22 implemented operations; the successful and aborted browser runs remained persisted.

## Baseline and failing evidence

The target started as a new repository with no existing implementation/test suite. Imported upstream suites were not run wholesale; imported source and affected contracts are tested in this slice. Existing foundation repositories were not modified.

Assertion-level failing tests preceded the evidence and source-revision fixes. The root cross-service test initially failed `undefined !== 1` because no evidence ID was attached, then passed after actual acquisition and the completion hook were connected. The public-tree checker initially rejected valid TS in its JS syntax path; a failing behavioral test reproduced that before the Node type-stripping fix.

Native transport tests in the restricted tool sandbox produced loopback `connect EACCES 127.0.0.1` and unreliable process-tree termination. An approved unrestricted retry was required; those sandbox runs were not counted as native passes. An interim combined run caught the source-hash assertion while the subagent's test-first change was still in progress; the completed implementation passed it.

Component reports include their red/green evidence and honest methodology limits:

- [Platform verification](platform-verification.md)
- [Evidence verification](evidence-verification.md)
- [Transport verification](transport-verification.md)

Not every integration path was built through a separate strict test-first cycle; several additional process/transport checks were added as falsification tests. No blanket TDD claim is made.

## Browser verification

Observed normal desktop and 390px viewport. An initial narrow-screen table overflow was corrected; after connection with real run history, document clientWidth and scrollWidth were both 375 CSS pixels (scrollbar excluded). The table scrolls within its own container. Browser error/warning log query returned an empty list.

A local screenshot is retained in the task outputs, not published with private machine paths. A disposable browser test credential was used only for verification; the service was then restarted with its generated local token file. Token contents were not logged or committed.

## Boundaries and remaining work

- Native Actors are trusted code using service-user permissions; no container isolation is claimed.
- One service per data directory. Multi-instance ownership and leadership are future work.
- Entrypoint hashes are pinned; the complete dependency/build graph is not yet pinned.
- Logs are bounded, but Actor output disk quotas and general storage paging remain later work.
- Source fixture retains UTF-8 content; general HTML extraction, PDF/OCR, claim-support assessment, and the model picker are not delivered here.
- HTTP/MCP expose implemented operations. Wider research, full CRUD/control parity, container builds, and arbitrary Apify compatibility remain on the plan.
- Local Windows behavior is observed; Linux CI results must be inspected separately after publication.

The next implementation milestone is the broader Wagalo research/evidence integration, followed by model routing and selected Wigolo collection/extraction modules. The public development slice is a verified foundation for that work, not a claim that the entire PRD is complete.
