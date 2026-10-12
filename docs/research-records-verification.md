# Native records in bounded research

The existing research service now selects the native Longmont records route for explicit Longmont records/council proceedings/minutes intent, an operator-selected exact official records portal, or that exact portal discovered during ordinary search. Other questions keep general discovery. The fixed official origin/path must match; a lookalike host or different port is not a verified portal.

This reuses Wagalo `deepResearch`, planner, requirement state, reservations, duplicate detection and durable run storage unchanged. No `collect.ts` changes. `records-route.ts` is narrow acquisition glue invoking the previously qualified guarded native discovery methods. It requires a uniquely matching actual catalogue name `CCO - Council Proceedings` and uses that returned ID; fixture ID711 deliberately differs from deployed111. No guessed IDs or arbitrary endpoint/body/header dispatch.

The first double-quoted operator term (straight or curly quotes, at most160 characters) supplies the query. Otherwise logged bounded question terms supply at most8 words/160 characters; an empty term set falls back explicitly to `Longmont`. `recordsRoute` retains query, querySource, trigger, native type ID/name, status and snapshot. These terms are lexical retrieval intent, not interpreted dates or semantic proof.

One native fulltext query occupies one existing logical search slot; its catalogue/config bootstrap is the native adapter's separately bounded supporting work. Native hits enter the collector's existing acquisition-priority seam and selected PDF downloads occupy existing fetch slots/reservations. The exact run cancellation/deadline signal reaches catalogue, native query and download. Portal discovery queues a native query only if another existing search slot remains; a pending route at budget exhaustion remains an explicit warning/PARTIAL rather than hidden successful coverage. General failed/blocked receipts remain retained and prevent COMPLETE.

Native query request/response evidence and dates/truncation remain in `searchReceipts[].nativeRecords`; `sources[].recordsProvenance` links search snapshot, native response evidence, selected document metadata and durable download snapshot. Original PDF evidence IDs, contentType, bytes/text hashes and retrieval time reach the research packet for downstream document jobs. Binary PDF text stays empty; hit summaries are discovery candidates and never passages/facts. Native truncated or unknown coverage and unextracted PDF sources remain PARTIAL.

## Assertion checks

Commands ran with Node24 and guarded fixture HTTP responses only. No live acquisition, search, model or OCR calls were made for this integration slice.

- Baseline: `node --test tests/research-outcomes.test.mjs`;5 passed,0 failures/skips,386.9896ms. Full output `../outputs/Siftwing-research-records-baseline.txt`.
- Meaningful RED: `node --test tests/research-records.test.mjs`; explicit records intent unexpectedly called ordinary search (`1 !== 0`);1 failed,695.4528ms. Full output `../outputs/Siftwing-research-records-red.txt`.
- Final GREEN: `node --test tests/research-records.test.mjs tests/research-outcomes.test.mjs tests/research-lifecycle.test.mjs tests/research-budgets.test.mjs`;12 passed,0 failed/cancelled/skipped,4646.4605ms. Full output `../outputs/Siftwing-research-records-green.txt`.

One composite new integration case exercises the actual guarded discovery/evidence/SQLite services: explicit quoted query with1 search/1 PDF fetch; alternate catalogue ID; raw date/native truncation retention; zero PDF/summary passages; discovered portal requiring a second slot with preserved failed general receipt; offline service recreation returning identical source/receipt provenance without dispatch; and shutdown during the native response stream followed by restart without repeating that native attempt. Existing adjacent tests exercise ordinary questions, failed discovery, seed priority, reserved fetch budgets, retained-source validation, physical cancellation and active deadline persistence.

The first interruption fixture incorrectly used an injected stream that ignored its request signal and hung; that run was stopped. The fixture was corrected to mirror the existing guarded acquisition fixture's signal-bound stream behavior, then the final suite above passed. A shell quoting/parser error during that fixture edit executed no change/test. Those failed attempts are not presented as behavioral RED or final GREEN proof.

## Recovery scope and handoff

An interrupted native dispatch has a durable pre-dispatch marker. On research restart/resume, an unrecorded attempted query is conservatively charged as one `RECORDS_INTERRUPTED` logical search, retained as a gap and not retried automatically. Already acquired sources/receipts and completed native links rehydrate from the same run and stores. This does not claim transparent replay of candidates that were interrupted between query completion and collector acquisition; such a gap is explicit and may exhaust the selected budget.

Root can exercise the default HTTP research factory with a question such as `Find Longmont council minutes mentioning "YMCA"`, maxSearches1/maxFetches1, then send its actual PDF evidence to the existing document service and selected frozen gateway route. No such new live/OCR/generation workflow has been run in this slice. Original A2.6 full grounded answer remains OPEN until that actual document/page-linked workflow is proved. Semantic support remains false.

## Canonical native-document boundary correction

The later actual automatic budget query selected native URL `/Document/2682787/?ForceDownload=true`, while the collector's canonical form removes that trailing path slash. Exact string lookup failed to select the pinned native download identity for the no-slash form. `selectedRecord` now imports the same existing Wagalo `canonicalUrl` function from `research-state.ts` for comparison. It additionally requires the original origin and exact query string, so unfamiliar IDs, changed/additional query fields (including otherwise removable tracking fields), and foreign origins do not enter native download. It returns only the catalogue-selected snapshot/document identity; `recordsDownload` continues reading the original native URL from its pinned snapshot. Original response/URL metadata is unchanged.

One focused regression uses the exact retained native response's URL/ID shape and literal expected snapshot/document identity. It checks original and collector-canonical forms, rejects unfamiliar ID/query/origin, and verifies the selected identity dispatches to native download rather than generic fetch while preserving the original URL. This is deterministic boundary proof, not another native request or a claim about the underlying HTTP failure cause.

- RED: `node --test tests/research-records-canonical.test.mjs`; expected pinned identity but returned null;1 failed,133.3001ms. Full output `../outputs/Siftwing-records-canonical-red.txt`.
- Parent-requested fragment/userinfo rejection was added to the same focused case. Fragment RED returned the selected identity instead of null; full output `../outputs/Siftwing-records-canonical-spoof-red.txt`. The correction explicitly rejects requested credentials/fragment without changing exact-query/origin comparison.
- Final GREEN: `node --test tests/research-records-canonical.test.mjs tests/research-records.test.mjs`;2 passed,0 failed/cancelled/skipped,774.9323ms. Full output `../outputs/Siftwing-records-canonical-green.txt`.

Only `records-route.ts`, its glue-origin hash, the focused regression and this documentation changed. No collector/service/app changes, native rerun, OCR or model call occurred. The failed actual automatic-run receipt and [its qualification document](automatic-records-native-verification.md) remain unchanged; full automatic PDF acquisition is still not proved by this correction.
