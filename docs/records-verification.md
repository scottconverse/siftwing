# Public records route verification

API-neutral Longmont catalogue/search/get/download methods now compose with existing discovery and shared `public_records_catalog`, `public_records_search`, `public_records_get`, `public_records_download` operations. Actor KV `records_get` is unchanged. Existing registry supplies HTTP/CLI/MCP exposure; there is no new console flow or automatic question planner in this slice.

Executable reuse invokes adapted Wagalo `http.ts`/`ssrf.ts`, Wigolo robots/politeness and existing SQLite/evidence stores. The native client was inspected for its contract only; no proprietary application implementation was copied. New `records.ts` is integration glue. Native catalogue/query/date fields are retained, not guessed from labels.

## Focused assertion evidence

Commands ran from the repository with Node24, without live provider/model/OCR dispatch. Full output is retained in the parent outputs directory.

- Baseline `node --test tests/discovery-service.test.mjs`:9 passed,0 failed/skipped,1108.8187ms. `Siftwing-records-baseline.txt`.
- Core RED `node --test tests/discovery-records.test.mjs`: `native records search must exist` assertion failed (`undefined` versus `function`);1 failed,551.3576ms. `Siftwing-records-red.txt`.
- Shared operation RED: same focused file failed `shared records catalog operation must dispatch` (`undefined` versus `true`);1 failed,888.7678ms. `Siftwing-records-operation-red.txt`. An earlier mistaken import name was corrected before this behavioral RED; the import failure is not counted as behavioral proof.
- Durable download-link RED: same focused file failed `download must persist the selected search-to-original evidence link`;1 failed,738.6894ms. `Siftwing-records-provenance-red.txt`.
- Final GREEN `node --test tests/discovery-records.test.mjs tests/discovery-service.test.mjs`:10 passed,0 failed/cancelled/skipped,1241.8578ms. `Siftwing-records-green.txt`.

One composite fixture exercises actual guarded discovery/evidence/SQLite integration with injected native responses: verified catalogue→exact bounded POST→retained native JSON→selected original PDF; truncated/PARTIAL versus valid empty versus HTTP200 access shell; preserved raw date fields; arbitrary endpoint/unselected ID rejection; private download redirect denial; and an independently reopened discovery store reading durable download provenance with a transport forbidden to dispatch. Existing acquisition cases cover robots denial, address guards, cancellation, byte limits and original PDF retention without binary text passages.

## One actual native workflow

Ignored runner `work/records-native-live.mjs` used `createHttpService` default factories and a new isolated Platform, with no injected HTTP transport. One search and one selected download;0 OCR calls,0 model calls. Shared services/configuration were untouched, no credentials were used, no provider retries. Started `2026-10-12T16:53:44.431Z`, completed `2026-10-12T16:53:50.159Z`.

- Private receipt: parent outputs `Siftwing-records-native-2026-10-12T16-53-44.424Z.json`.
- Retained store: `work/records-native-2026-10-12T16-53-44.424Z`.
- Query `YMCA`, native docType111, limit3: `TRUNCATED`/`PARTIAL`, native truncation true. Snapshot `8bf50fa9-7dad-4c70-b47c-996fe47be454`.
- Native response evidence `E2f19e5a2-934d-4eb3-b766-3867434d6f33`, exact request/response provenance retained.
- Selected native ID2630615/title `8/22/2023 - Regular Session`; other returned IDs2919676 and266554. Hits are candidates, not verified document facts.
- Original PDF evidence `E6c090bb4-1fa4-4e62-a0f7-872c828ae8fe`; SHA256 `d12e76cf40a8188144bc5f5685bf68599cbd08227461de81a8ab8852104d9e5f`; retrieved `2026-10-12T16:53:49.926Z` from the fixed native download URL.
- Metadata-only pypdf inspection of those bytes measured14 pages, unencrypted; per-page media box/rotation retained in the receipt. No OCR/PDF text extraction. Raw PDF creation/modification is `D:20231204142914-07'00'`, not an inferred meeting/publication date.

The actual run preceded the additive durable download-snapshot change. Its search snapshot, native response bytes, PDF bytes and returned linkage remain retained. New `downloadSnapshotId` persistence is demonstrated by the reopened-store fixture, not claimed retroactively for that live run. No second acquisition was used to restage evidence.

## Bounds and open gates

Catalogue bootstrap allows3 fixed API requests, search1 fulltext POST, responses at most2MB, request timeout7s; existing robots fetches, politeness and guarded download redirects are additional actual network work. No retries. Catalogue freshness5min; fresh searches with offline snapshots; PDF acquisition uses existing10min cache/conditional validation with actual cache age. These per-operation bounds are not proof of automatic research global-budget integration.

Native truncated/unknown coverage remains PARTIAL. Missing structured dates/pages remain null. PDF empty text retains `DOCUMENT_REQUIRES_EXTRACTION`. Search-to-original linkage is durable; factual page/paragraph proof is still absent. A2.6 automatic research→document processing→grounded answer is OPEN. This slice claims no full archive coverage, robots bypass, semantic certification, page citation or complete question workflow.
