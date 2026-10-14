# M5 acceptance

Started 2026-10-13 05:51:36 UTC on clean main `064c955`; branch `m5`.
Budget: 4 active hours, 40 minutes per row, stop after 30 minutes without progress; one failed check and two corrections per defect. No subagents, installs, pushes or merges. Scratch: `work/m5-data`; process ledger: `work/m5-processes.txt`.

| Row | Status | Evidence |
| --- | --- | --- |
| M5-1 | PASS | Memory, threads and queued close fix; eight document tests and scoped suite |
| M5-2 | PASS | Three scanned pages with text and images |
| M5-3 | PASS | Real retained PDF, OCR A then embedded B |
| M5-4 | PASS | Search completed document text with page provenance |
| M5-5 | PASS | Console PDF processing and page view |
| M5-6 | PASS | ABORTED within five seconds; both Python PIDs absent |
| M5-7 | PASS | Gateway cited PDF answer |
| M5-8 | PASS | Unreviewed OCR omitted; verified span available |
| M5-9 | PASS | Final scoped suite and three empty process lists |

## M5-1

Reuses the existing Wagalo-derived worker lifecycle, retained document store and CPU Docling/RapidOCR pipeline. Changes only the requested reserve, thread count, allocation after lease, and suite inclusion. Worker Python change is limited to `num_threads=request.get('threads', 1)`.

Validation: npm test exited 0, 107/107 tests, including all eight document tests.

Retry record: restricted hardware probing delayed the one-second check; correction 1 ran with normal Windows probe access (8/8). Concurrent full-suite execution exposed allocation after asynchronous probes allowing request reordering; correction 2 acquires the slot before probing, then allocates identity. Active failures retain identity; rejected queued work has none. Final required suite passed. No deadline assertion was loosened.

```text

> siftwing@0.1.0-dev.2 test
> node --test tests/check.test.mjs tests/cli-commands.test.mjs tests/collections.test.ts tests/config-loader.test.mjs tests/config-runtime.test.mjs tests/console-evidence.test.mjs tests/discovery-records.test.mjs tests/discovery-service.test.mjs tests/discovery-sitemap.test.mjs tests/discovery.test.ts tests/download-budget.test.mjs tests/evidence.test.ts tests/extraction-landmark.test.mjs tests/extraction-schema.test.mjs tests/integration.test.mjs tests/m3-cancel.test.mjs tests/m3-limits.test.mjs tests/m3-page-kinds.test.mjs tests/mcp-names.test.mjs tests/platform.test.mjs tests/primegov-acquisition.test.mjs tests/research-budgets.test.mjs tests/research-lifecycle.test.mjs tests/research-outcomes.test.mjs tests/research-passages.test.mjs tests/research-records-canonical.test.mjs tests/research-records-intent.test.mjs tests/research-records.test.mjs tests/research-transports.test.mjs tests/research.test.mjs tests/transports.test.mjs tests/m4-synthesis.test.mjs tests/m4-cancel.test.mjs tests/m4-failures.test.mjs tests/documents.test.mjs

(node:4308) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (0.8299ms)
✔ public-tree scanner detects private keys but permits credential references (0.5679ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (257.5632ms)
✔ version is local and help advertises every required product CLI verb (804.1028ms)
✔ serve starts the owned authenticated service and mcp uses that same live service (2097.6871ms)
✔ product CLI verbs dispatch exact JSON to existing authenticated operations (3613.2018ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (47.6985ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (41.0099ms)
✔ retained search locates passages using original Unicode character offsets (20.3572ms)
✔ explicit bounded TOML policies normalize without defaults, leaking path/content or mutating configuration (118.3362ms)
✔ startup TOML policy reaches shared service consumers and changes only after restart (714.3744ms)
✔ opening a matched retained source requests its original passage offset (5.3394ms)
✔ records search uses actual configured catalog and strict bounded POST, retains native provenance and downloads only selected IDs under robots (143.958ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (72.3957ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (74.2459ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (73.8314ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (247.7198ms)
✔ robots named agent rules block acquisition without fetching disallowed source (56.8364ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (70.1559ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (137.8051ms)
✔ explicit schema completion uses the shared broker and rejects controls before acquisition (248.3687ms)
✔ PDF acquisition retains original bytes for document processing without treating binary content as source passages (67.2566ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (77.7694ms)
✔ caller schema extraction shares strict operation validation and retained evidence without network (62.5373ms)
✔ failed general discovery hands explicit Longmont intent to bounded retained sitemap candidates (124.4923ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.6277ms)
✔ document worker preserves a physical memory reserve before inference (2.1767ms)
✔ source fixture ledger retains all page outcomes and exact UTF-16 offsets without fabricating OCR (1840.4855ms)
✔ document service requires retained original evidence and declares CPU baseline without loading models (32.4574ms)
✔ real generated mixed PDF retains every page, OCR provenance, images and exact page passages (18488.9078ms)
OCR progress import-numpy
OCR progress import-pdf
OCR progress parse-pdf
OCR progress classified
OCR progress import-docling
OCR progress convert-docling
OCR progress extracted
✔ one scanned PDF page runs the actual Docling RapidOCR ONNX CPU baseline within memory limits (15678.7494ms)
✔ abort terminates the actual native Python child and persists failed document identity (1856.5145ms)
✔ deadline terminates startup work before models can bypass its budget (1311.4072ms)
✔ service close rejects queued work and settles after active native worker termination (1774.5531ms)
✔ explicit attachment bytes are guarded, cache-checked and durably propagated through ordinary/native research (345.147ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (43.8635ms)
✔ evidence get and page detect modified extracted text without matching stored hash (58.0726ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (74.5001ms)
✔ primary landmark retains conditional introduction beside a larger article and table (28.137ms)
✔ deterministic schema fields require locally valid types and unique exact retained leaf bindings (58.9498ms)
✔ explicit schema completion preserves deterministic fields and bounds protocol repair, grounding and settlement (44.1706ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (1616.7112ms)
{"via":"API","status":"CANCELLED","elapsedMs":1391,"lateResultChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":1421,"lateResultChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":1412,"lateResultChanged":false}
✔ M3-6 research_cancel is shared, bounded, terminal and rejects late search results (5226.4107ms)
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
    "remainingMs": 7887
  },
  "privateTargetRequested": false,
  "streamClosed": true,
  "sentBytes": 1536
}
✔ M3-11 private redirects, streaming byte limits and timeouts are recorded in a bounded research result (7356.1051ms)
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
✔ M3-4 names HTTP 403, empty 200 and JS shell while continuing to retain readable evidence (378.3217ms)
{"via":"API","status":"CANCELLED","elapsedMs":9,"lateResultChanged":false,"researchChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":359,"lateResultChanged":false,"researchChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":24,"lateResultChanged":false,"researchChanged":false}
✔ M4 cancel is terminal within 5 seconds through API CLI MCP; late output cannot change it (1710.8366ms)
{"case":"down","status":"FAILED","failure":"GATEWAY_UNAVAILABLE","researchChanged":false,"dispatched":1}
{"case":"401","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","researchChanged":false,"dispatched":1}
{"case":"budget","status":"FAILED","failure":"PROMPT_BUDGET","researchChanged":false,"dispatched":0}
{"case":"malformed","status":"FAILED","failure":"MALFORMED_MODEL_OUTPUT","researchChanged":false,"dispatched":2}
{"case":"timeout","status":"TIMED-OUT","failure":"TIMEOUT","researchChanged":false,"dispatched":1}
{"case":"401 during first route registration","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","crashed":false}
✔ M4 gateway down, 401, prompt budget, malformed output and timeout are named and preserve M3 (328.2179ms)
✔ M4.1 admits a plain sentence with an exact quote and withholds failed rules (12.5016ms)
ℹ {"answer":"The Council meets on Tuesdays at 7pm.","quote":"Council 😊 meets on Tuesdays at 7pm.","withheld":[{"text":"The Council meets on Tuesdays at 9pm.","quote":"Council 😊 meets on Tuesdays at 7pm.","passageId":"P1","status":"WITHHELD","reason":"FACTS_NOT_IN_QUOTE","missingFacts":["9pm."]},{"text":"Agendas are published online.","quote":"Agendas are published online.","passageId":"unknown","status":"WITHHELD","reason":"QUOTE_NOT_FOUND"},{"text":"Agendas are published online.","quote":"Agendas are published online.","status":"WITHHELD","reason":"NO_CITATION"}]}
✔ M4.1 all-withheld output is empty with an explicit reason (1.4761ms)
✔ M4.1 does not shorten a claim to evade the 150-word answer limit (2.0756ms)
✔ M4.1 uses the specified normalization for times dates and dollar amounts (1.1397ms)
✔ M4.1 checks capitalized names against quote source title and question (1.1404ms)
✔ M4.1 preserves numeric signs and checks a capitalized name after a numeric first word (3.1148ms)
ℹ {"signedAmount":"FACTS_NOT_IN_QUOTE","nameAfterYear":"NAMES_NOT_IN_CONTEXT"}
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (411.7788ms)
✔ prefixed direct search cancellation reaches actual fixture work through HTTP and stdio (708.4034ms)
✔ documented extract/research/status/cancel verbs dispatch their shared operations without native work (82.7349ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (1033.6187ms)
✔ Actor registry is persistent across restart (47.7826ms)
✔ Actor run refuses changed source revision (42.7971ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (24.3501ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (3040.5044ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (1257.3281ms)
✔ abort and timeout stop live Actor and its child without late writes (4989.1822ms)
✔ schedule fires once and webhook outbox retries after restart (518.3907ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (1218.7043ms)
✔ real Apify Actor persists dataset, records and task after restart (484.3361ms)
✔ PrimeGov schedule records retain bytes, explicit dates and document relationships; empty and malformed are distinct (86.6159ms)
✔ PrimeGov portal HTML stays partial even when menu and form text are long (73.154ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (73.9957ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (85.5368ms)
✔ research refuses requirement support referencing absent retained evidence (50.4008ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (165.5484ms)
✔ research active deadline budget persists across pause and resume (3053.8806ms)
✔ direct Platform close physically interrupts active research before closing its shared database (44.6068ms)
✔ generic year-end document relation persists from the current parent when download exceeds the bound (106.6627ms)
✔ generic collector follows ordinary documents without specializing page headings into legal searches (73.8434ms)
✔ document follow-through uses remaining allowance and traverses generic portal attachment links (180.0003ms)
✔ partial sitemap discovery stays PARTIAL even when the acquired page satisfies its requirement (44.6513ms)
✔ attachment discovery uses the exact new acquisition rather than an older same-URL record (61.4371ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (47.5074ms)
✔ partial source matching all requirements remains PARTIAL (44.8778ms)
✔ repeated failing discovery does not evade the physical search-call budget (50.3083ms)
✔ explicit seed source is acquired before ranked alternatives consume the fetch budget (43.116ms)
✔ requirement tracks preserve explicit question context for municipal discovery (2.9006ms)
✔ research passage offsets match retained source after trimming whitespace (1.3175ms)
✔ research uses generic planning unless legal mode is explicitly requested (2.0265ms)
✔ bounded passages retain complete Markdown destinations and do not clip links at the character budget (1.4282ms)
✔ paragraph context preserves conditional openings and later authority facts within existing bounds (1.5124ms)
✔ collector-canonical native URL resolves only its pinned record identity and preserves the native download route (2.9046ms)
✔ meeting and agenda discovery does not become a proceedings-only records search (2.8378ms)
✔ bounded research selects catalogue-confirmed native records, retains PDF/provenance offline and preserves failed discovery gaps (191.7129ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (163.6249ms)
✔ HTTP research controls share durable runs and return honest partial packets (73.3982ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (93.587ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (59.7864ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (76.8608ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (147.0761ms)
✔ generic default question preserves late named subject within the query character allowance (3.5587ms)
✔ generic research query preserves custom requirement after a long question and unrelated context (1.5487ms)
✔ research surface tokens prevent substring navigation from consuming the only acquisition (79.58ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (54.8778ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (538.6994ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (1298.48ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (84.1599ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (62.1112ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (605.2635ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (768.6286ms)
ℹ tests 107
ℹ suites 0
ℹ pass 107
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 41649.796

```

## M5-2

```json
{
  "status": "PASS",
  "runId": "ae7c341a-c27d-4487-a09b-721aef88829c",
  "documentId": "D73c874a5-cdf3-4568-9b33-3e813dc5848f",
  "outcome": "PARTIAL",
  "runtimeSeconds": 18.291,
  "pages": [
    {
      "page": 1,
      "outcome": "uncertain",
      "ocrCharacters": 1211,
      "pageImageHash": "2f4f5e854eebd90e543b3eee206b98f6e4f49bd8af1673123b08affa11bb7c00"
    },
    {
      "page": 2,
      "outcome": "uncertain",
      "ocrCharacters": 1147,
      "pageImageHash": "99d8b4036190641a9144e59fbaf963b1d31ff024276a8ffb2b9f89642210e3d4"
    },
    {
      "page": 3,
      "outcome": "uncertain",
      "ocrCharacters": 1146,
      "pageImageHash": "248d6d519bcf11dfb4a915245f65b18b1fe65cb586669f393dcc81b72219fb9f"
    }
  ]
}
```

Page 1 retained text:

```text
Scanned-style sample (image-only pages)
Page 1 of 3
This document is a machine-generated sample file. It contains no real data: every name, number, and
figure on this page is placeholder content produced for software testing.
Use it to exercise PDF tooling — text extraction, page manipulation, rendering, compression — without
worrying about licensing or privacy. The file is dedicated to the public domain under CCo.
Text on this page is real, extractable text set in a standard font, not an image. A text-extraction tool
should recover these paragraphs verbatim, in reading order, with no OCR involved.
Page boundaries matter for testing. Each page carries a heading with its own page number so that split,
extract, reorder, and delete operations can be verified against what the output claims.
If a tool you are testing reports a different page count, a different order, or drops one of these
paragraphs, the tool — not this file — is the thing to investigate next.
A reasonable test suite checks the boring cases first: one page, ten pages, a page with nothing on it, a
page rotated sideways. The files in this collection cover each of those separately.
CCO / public domain -
generated sample, no real data
```

## M5-3

Defaults: 600 seconds in the service and both job boundaries; explicit shorter deadlines are unchanged. Original PDF evidence remains empty text. OCR A ran before embedded-text B, with no overlapping document workers.

```json
{
  "researchRunId": "R48248a7e-2b10-4e41-b83f-92b82be8293a",
  "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
  "originalTextLength": 0,
  "jobs": {
    "A": {
      "runId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "ocr": true,
      "outcome": "PARTIAL",
      "runtimeSeconds": 165.051,
      "workerRuntimeSeconds": 160.188,
      "tables": 11,
      "threads": 8,
      "pages": [
        {
          "page": 1,
          "kind": "mixed",
          "outcome": "uncertain",
          "warnings": [
            "OCR_READING_ORDER_UNMAPPED_OR_AMBIGUOUS"
          ]
        },
        {
          "page": 2,
          "kind": "mixed",
          "outcome": "uncertain",
          "warnings": [
            "OCR_NO_YIELD"
          ]
        },
        {
          "page": 3,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 4,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 5,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 6,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 7,
          "kind": "text",
          "outcome": "uncertain",
          "warnings": [
            "OCR_READING_ORDER_DIRECTION_UNQUALIFIED"
          ]
        },
        {
          "page": 8,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 9,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 10,
          "kind": "text",
          "outcome": "uncertain",
          "warnings": [
            "OCR_READING_ORDER_UNMAPPED_OR_AMBIGUOUS"
          ]
        },
        {
          "page": 11,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 12,
          "kind": "text",
          "outcome": "uncertain",
          "warnings": [
            "OCR_READING_ORDER_DIRECTION_UNQUALIFIED",
            "OCR_UNCERTAIN_VERIFY_CRITICAL_VALUES"
          ]
        },
        {
          "page": 13,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        }
      ]
    },
    "B": {
      "runId": "0a4f11bc-3ed0-478d-b350-f4ddf9a53442",
      "documentId": "D2ab908cb-db1c-46d8-959f-2bad40617d6e",
      "ocr": false,
      "outcome": "COMPLETE",
      "runtimeSeconds": 156.842,
      "workerRuntimeSeconds": 152.375,
      "tables": 11,
      "threads": 8,
      "pages": [
        {
          "page": 1,
          "kind": "mixed",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 2,
          "kind": "mixed",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 3,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 4,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 5,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 6,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 7,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 8,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 9,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 10,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 11,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 12,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        },
        {
          "page": 13,
          "kind": "text",
          "outcome": "extracted",
          "warnings": []
        }
      ]
    }
  }
}
```

## M5-4

Search reads confirmed completed document results alongside the existing source index. It never copies document text into evidence storage. Page 13 phrase and exact document offsets resolve through the same API, CLI and MCP operation.

```json
{
  "status": "PASS",
  "query": "ACA online permits",
  "equivalentTransports": [
    "API",
    "CLI",
    "MCP"
  ],
  "evidenceUnchanged": true,
  "originalEvidenceTextLength": 0,
  "hits": [
    {
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "page": 1,
      "method": "text-layer",
      "channel": "embedded",
      "sourceUrl": "https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf",
      "title": "longmontcolorado.gov",
      "retrievedAt": "2026-10-13T06:07:52.382Z",
      "start": 22,
      "end": 522,
      "text": "Building Services Division\nPermits Month Year to Date Month Year to Date Month Year to Date Month Year to Date\nTotal Number of Permits Issued 363 5,377 $20,621,120 $404,289,141 390 6,839 $39,336,419 $458,752,781\nResidential New SF Detached 9 70 $3,786,605 $32,185,038 10 79 $5,691,676 $38,616,537\nResidential New SF Attached 0 83 $0 $27,091,630 5 83 $1,188,918 $30,700,977\nResidential New MultiFamily 0 35 $0 $164,421,479 2 28 $22,734,631 $145,703,406\nResidential New Condos 0 6 $0 $815,970 0 30 $0 $",
      "offsetScope": "retained-document-text",
      "outcome": "uncertain",
      "eligibleForSupportedFacts": false,
      "warnings": [
        "UNTRUSTED_EVIDENCE",
        "OCR_READING_ORDER_UNMAPPED_OR_AMBIGUOUS"
      ]
    },
    {
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "page": 13,
      "method": "text-layer",
      "channel": "embedded",
      "sourceUrl": "https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf",
      "title": "longmontcolorado.gov",
      "retrievedAt": "2026-10-13T06:07:52.382Z",
      "start": 31990,
      "end": 32478,
      "text": "$1,806,908\nTOTAL 2,251 $33,061,957 184 $12,924,960 6 $787,622 2,357 $32,025,852\n* Examples of other permits includes signs and  ACA online permits. \n \n \n \nOther Building Permit Data\n(BY-TYPE OF PERMIT)\nOTHER MUNICIPAL OTHER PERMITS*OTHER NON-RESIDENTIALOTHER RESIDENTIAL\n2025\n$0\n$2,000,000\n$4,000,000\n$6,000,000\n$8,000,000\n$10,000,000\n$12,000,000\n$14,000,000Valuation of Permits\nValue of Other Permits by Type\n2025\nOTHER RESIDENTIAL OTHER NON-RESIDENTIAL OTHER MUNICIPAL OTHER PERMITS*\n13",
      "offsetScope": "retained-document-text",
      "outcome": "extracted",
      "eligibleForSupportedFacts": true,
      "warnings": [
        "UNTRUSTED_EVIDENCE"
      ]
    },
    {
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "documentId": "D2ab908cb-db1c-46d8-959f-2bad40617d6e",
      "documentRunId": "0a4f11bc-3ed0-478d-b350-f4ddf9a53442",
      "page": 1,
      "method": "text-layer",
      "channel": "embedded",
      "sourceUrl": "https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf",
      "title": "longmontcolorado.gov",
      "retrievedAt": "2026-10-13T06:07:52.382Z",
      "start": 22,
      "end": 522,
      "text": "Building Services Division\nPermits Month Year to Date Month Year to Date Month Year to Date Month Year to Date\nTotal Number of Permits Issued 363 5,377 $20,621,120 $404,289,141 390 6,839 $39,336,419 $458,752,781\nResidential New SF Detached 9 70 $3,786,605 $32,185,038 10 79 $5,691,676 $38,616,537\nResidential New SF Attached 0 83 $0 $27,091,630 5 83 $1,188,918 $30,700,977\nResidential New MultiFamily 0 35 $0 $164,421,479 2 28 $22,734,631 $145,703,406\nResidential New Condos 0 6 $0 $815,970 0 30 $0 $",
      "offsetScope": "retained-document-text",
      "outcome": "extracted",
      "eligibleForSupportedFacts": true,
      "warnings": [
        "UNTRUSTED_EVIDENCE"
      ]
    },
    {
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "documentId": "D2ab908cb-db1c-46d8-959f-2bad40617d6e",
      "documentRunId": "0a4f11bc-3ed0-478d-b350-f4ddf9a53442",
      "page": 13,
      "method": "text-layer",
      "channel": "embedded",
      "sourceUrl": "https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf",
      "title": "longmontcolorado.gov",
      "retrievedAt": "2026-10-13T06:07:52.382Z",
      "start": 31503,
      "end": 31991,
      "text": "$1,806,908\nTOTAL 2,251 $33,061,957 184 $12,924,960 6 $787,622 2,357 $32,025,852\n* Examples of other permits includes signs and  ACA online permits. \n \n \n \nOther Building Permit Data\n(BY-TYPE OF PERMIT)\nOTHER MUNICIPAL OTHER PERMITS*OTHER NON-RESIDENTIALOTHER RESIDENTIAL\n2025\n$0\n$2,000,000\n$4,000,000\n$6,000,000\n$8,000,000\n$10,000,000\n$12,000,000\n$14,000,000Valuation of Permits\nValue of Other Permits by Type\n2025\nOTHER RESIDENTIAL OTHER NON-RESIDENTIAL OTHER MUNICIPAL OTHER PERMITS*\n13",
      "offsetScope": "retained-document-text",
      "outcome": "extracted",
      "eligibleForSupportedFacts": true,
      "warnings": [
        "UNTRUSTED_EVIDENCE"
      ]
    }
  ],
  "mcpPid": 63584
}
```

## M5-5

Observed research Process PDF button with OCR toggle. The console-created real job completed with 13 extracted text-layer pages. The request omitted maxPages and timeoutSecs; the shared service used 600 seconds. A nonempty zero deadline was rejected before job creation. Every page offers the retained text and original page image; Cancel is present.

```json
{
  "status": "PASS",
  "runId": "7b92a89f-857c-4e0d-87d2-7d4072e501f0",
  "input": {
    "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
    "ocr": false
  },
  "serviceTimeoutSecs": 600,
  "pages": [
    {
      "page": 1,
      "outcome": "extracted"
    },
    {
      "page": 2,
      "outcome": "extracted"
    },
    {
      "page": 3,
      "outcome": "extracted"
    },
    {
      "page": 4,
      "outcome": "extracted"
    },
    {
      "page": 5,
      "outcome": "extracted"
    },
    {
      "page": 6,
      "outcome": "extracted"
    },
    {
      "page": 7,
      "outcome": "extracted"
    },
    {
      "page": 8,
      "outcome": "extracted"
    },
    {
      "page": 9,
      "outcome": "extracted"
    },
    {
      "page": 10,
      "outcome": "extracted"
    },
    {
      "page": 11,
      "outcome": "extracted"
    },
    {
      "page": 12,
      "outcome": "extracted"
    },
    {
      "page": 13,
      "outcome": "extracted"
    }
  ],
  "screenshots": [
    "M5-5-button.jpg",
    "M5-5-progress.jpg",
    "M5-5-pages.jpg",
    "M5-5-page-view.jpg"
  ],
  "invalidNonemptyDeadlineRejected": true,
  "pageViewImageLoaded": true
}
```

M5-5-button.jpg (local evidence file, not published)

M5-5-progress.jpg (local evidence file, not published)

M5-5-pages.jpg (local evidence file, not published)

M5-5-page-view.jpg (local evidence file, not published)

## M5-6

The existing worker taskkill /PID /T settlement is unchanged. Both launcher and actual progress-event child PID were recorded before cancellation.

```json
{
  "status": "PASS",
  "runId": "9c22c88c-4ab1-4f04-8fd5-cf89c9796717",
  "cancelledStatus": "ABORTED",
  "cancelMs": 493,
  "progressBeforeCancel": {
    "stage": "import-numpy",
    "pid": 63264,
    "updatedAt": "2026-10-13T06:27:31.058Z"
  },
  "launcherPid": 47944,
  "childPid": 63264,
  "processProof": "Get-Process -Id 47944 failed: process absent\r\nGet-Process -Id 63264 failed: process absent\r\n"
}
```

## M5-7

The approved default gateway now admits baseline document jobs using the unchanged main-path binding and OCR omission checks. Enhancements and other routes remain on the main path. The sole fact-rule change permits normalized tokens from the research question as well as the quote. No question-specific prompt wording was added.

```json
{
  "status": "PASS",
  "runId": "3e9f5102-2018-401d-9c4f-3a13e29569e0",
  "answer": "Longmont issued 5,377 building permits year to date.",
  "claims": [
    {
      "text": "Longmont issued 5,377 building permits year to date.",
      "quote": "Building Services Division\nPermits Month Year to Date Month Year to Date Month Year to Date Month Year to Date\nTotal Number of Permits Issued 363 5,377 $20,621,120 $404,289,141 390 6,839 $39,336,419 $458,752,781",
      "passageId": "P3",
      "status": "ADMITTED",
      "evidenceIds": [
        "E2a5c005b-dc40-4883-96f0-c1a532edd24c"
      ],
      "citations": [
        {
          "passageId": "P3",
          "title": "longmontcolorado.gov",
          "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
          "start": 22,
          "end": 233,
          "text": "Building Services Division\nPermits Month Year to Date Month Year to Date Month Year to Date Month Year to Date\nTotal Number of Permits Issued 363 5,377 $20,621,120 $404,289,141 390 6,839 $39,336,419 $458,752,781",
          "page": 1,
          "pageVerification": true,
          "documentRunId": "0a4f11bc-3ed0-478d-b350-f4ddf9a53442",
          "documentId": "D2ab908cb-db1c-46d8-959f-2bad40617d6e",
          "channel": "embedded",
          "documentTextHash": "017c29d447947162a24b3cd63c2f6f726dbbb6bd80b6dabd65e8ea9b565c9d80",
          "offsetScope": "retained-document-text",
          "ledgerLocator": {
            "documentRunId": "0a4f11bc-3ed0-478d-b350-f4ddf9a53442",
            "documentId": "D2ab908cb-db1c-46d8-959f-2bad40617d6e",
            "page": 1,
            "channel": "embedded"
          },
          "verificationScope": "retained-ledger-text-offsets",
          "coordinateAccuracy": "page",
          "artifactImmutabilityVerified": false,
          "pageImage": {
            "file": "page-1.png",
            "sha256": "8eb0cdd4d52f59d694ff65011acd6bff6cc92fe9a23681ee70787dbf02e0b619",
            "width": 1584,
            "height": 1224,
            "dpi": 144
          },
          "imageHashVerified": true,
          "method": "text-layer",
          "retrievedAt": "2026-10-13T06:07:52.382Z",
          "sourceUrl": "https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf",
          "finalUrl": "https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf",
          "textHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
          "bytesHash": "cf624a9660dc3a1868206960f25572ee48130edc9bc3aeb4c367c5bf56f47378",
          "sourceCompleteness": "partial",
          "quote": "Building Services Division\nPermits Month Year to Date Month Year to Date Month Year to Date Month Year to Date\nTotal Number of Permits Issued 363 5,377 $20,621,120 $404,289,141 390 6,839 $39,336,419 $458,752,781",
          "passageStart": 22,
          "passageEnd": 1859
        }
      ],
      "support": "exact_quote_fact_and_name_checks",
      "semanticSupportVerified": false
    }
  ],
  "withheld": [],
  "reportedModel": "gpt-6.1-sol",
  "page1Omissions": [],
  "documentRunIds": [
    "0a4f11bc-3ed0-478d-b350-f4ddf9a53442"
  ]
}
```

Console citation verified: page 1, text layer, original quote offsets 22–233. The exact complete quote is highlighted in the document text view; no page-image overlay is used.

PDF citation highlight (local evidence file, not published)

## M5-8

Before review, page 7 and 10 OCR were omitted as OCR_FACTS_UNVERIFIED. In Review retained OCR, the agent compared the original page 7 image and verified only the exact four-character year label 1974 at offsets 18462–18466, reviewer M5 coder, reviewerKind agent, criticalValuesChecked true. The image clearly shows 1974 at the left edge of the chart. No complete OCR sequence or missing year was certified. The second real-gateway synthesis includes this reviewed span as an actual source; all other OCR ranges remain omitted.

```json
{
  "status": "PASS",
  "beforeRunId": "e806d64a-69e6-4a8c-aca8-24bc5594ab2f",
  "afterRunId": "48cdfb13-e306-43e4-9f28-a7ec7c3b3c0f",
  "beforeOmissions": [
    {
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "page": 7,
      "channel": "ocr",
      "start": 18462,
      "end": 18681,
      "offsetScope": "retained-document-text",
      "documentTextHash": "e9e1392855bf1bd5d4b131c2f02225d4806759dc18fc4f1036c7ec3ccfbcb427",
      "eligibleForSupportedFacts": false,
      "reason": "OCR_FACTS_UNVERIFIED"
    },
    {
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "page": 10,
      "channel": "ocr",
      "start": 28543,
      "end": 28732,
      "offsetScope": "retained-document-text",
      "documentTextHash": "e9e1392855bf1bd5d4b131c2f02225d4806759dc18fc4f1036c7ec3ccfbcb427",
      "eligibleForSupportedFacts": false,
      "reason": "OCR_FACTS_UNVERIFIED"
    }
  ],
  "review": {
    "page": 7,
    "start": 18462,
    "end": 18466,
    "textHash": "e9e1392855bf1bd5d4b131c2f02225d4806759dc18fc4f1036c7ec3ccfbcb427",
    "pageImageHash": "893eceb803a8cf23a8f08adb5f60646e0829cdb24fc095913e903c25d3736807",
    "originalBytesHash": "cf624a9660dc3a1868206960f25572ee48130edc9bc3aeb4c367c5bf56f47378",
    "decision": "verified-exact",
    "reviewer": "M5 coder",
    "reviewerKind": "agent",
    "method": "visual-comparison",
    "criticalValuesChecked": true,
    "notes": "Visually compared the first chart year label, 1974, against the retained page 7 image. This exact four-character span alone is verified; the rest of the OCR remains unreviewed.",
    "id": "374ce095-0910-46c1-b137-cacaa75b5c41",
    "sequence": 1,
    "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
    "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
    "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
    "channel": "ocr",
    "parentStart": 18462,
    "parentEnd": 18681,
    "reviewedTextHash": "ec54e99514663edb97adef400fbf34a77daae108303d3da8008a7dfb4cdf0f52",
    "ocrCellsHash": "f631b1961bf3f3fa7bb330726788352309351f2a1b125ac93e2eefb39a486c4f",
    "ocrCellLocators": [
      {
        "index": 0,
        "start": 18462,
        "end": 18466,
        "box": {
          "l": 80.45766194661458,
          "t": 499.44124348958337,
          "r": 103.73336791992188,
          "b": 508.17124430338544,
          "coord_origin": "TOPLEFT"
        },
        "confidence": 1
      }
    ],
    "createdAt": "2026-10-13T06:34:03.955Z",
    "verificationScope": "operator-attested-ocr-span",
    "semanticSupportVerified": false,
    "sourceOutcome": "uncertain",
    "sourceWarnings": [
      "OCR_READING_ORDER_DIRECTION_UNQUALIFIED"
    ]
  },
  "reviewedSynthesisSource": {
    "passageId": "P6",
    "title": "longmontcolorado.gov",
    "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
    "start": 18462,
    "end": 18466,
    "text": "1974",
    "page": 7,
    "pageVerification": true,
    "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
    "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
    "channel": "ocr",
    "documentTextHash": "e9e1392855bf1bd5d4b131c2f02225d4806759dc18fc4f1036c7ec3ccfbcb427",
    "offsetScope": "retained-document-text",
    "ledgerLocator": {
      "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "page": 7,
      "channel": "ocr"
    },
    "verificationScope": "retained-ledger-text-offsets",
    "coordinateAccuracy": "cell",
    "artifactImmutabilityVerified": false,
    "ocrReview": {
      "page": 7,
      "start": 18462,
      "end": 18466,
      "textHash": "e9e1392855bf1bd5d4b131c2f02225d4806759dc18fc4f1036c7ec3ccfbcb427",
      "pageImageHash": "893eceb803a8cf23a8f08adb5f60646e0829cdb24fc095913e903c25d3736807",
      "originalBytesHash": "cf624a9660dc3a1868206960f25572ee48130edc9bc3aeb4c367c5bf56f47378",
      "decision": "verified-exact",
      "reviewer": "M5 coder",
      "reviewerKind": "agent",
      "method": "visual-comparison",
      "criticalValuesChecked": true,
      "notes": "Visually compared the first chart year label, 1974, against the retained page 7 image. This exact four-character span alone is verified; the rest of the OCR remains unreviewed.",
      "id": "374ce095-0910-46c1-b137-cacaa75b5c41",
      "sequence": 1,
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "channel": "ocr",
      "parentStart": 18462,
      "parentEnd": 18681,
      "reviewedTextHash": "ec54e99514663edb97adef400fbf34a77daae108303d3da8008a7dfb4cdf0f52",
      "ocrCellsHash": "f631b1961bf3f3fa7bb330726788352309351f2a1b125ac93e2eefb39a486c4f",
      "ocrCellLocators": [
        {
          "index": 0,
          "start": 18462,
          "end": 18466,
          "box": {
            "l": 80.45766194661458,
            "t": 499.44124348958337,
            "r": 103.73336791992188,
            "b": 508.17124430338544,
            "coord_origin": "TOPLEFT"
          },
          "confidence": 1
        }
      ],
      "createdAt": "2026-10-13T06:34:03.955Z",
      "verificationScope": "operator-attested-ocr-span",
      "semanticSupportVerified": false,
      "sourceOutcome": "uncertain",
      "sourceWarnings": [
        "OCR_READING_ORDER_DIRECTION_UNQUALIFIED"
      ]
    },
    "parentOcrPassage": {
      "start": 18462,
      "end": 18681
    },
    "pageImage": {
      "file": "page-7.png",
      "sha256": "893eceb803a8cf23a8f08adb5f60646e0829cdb24fc095913e903c25d3736807",
      "width": 1584,
      "height": 1224,
      "dpi": 144
    },
    "imageHashVerified": true,
    "method": "ocr",
    "retrievedAt": "2026-10-13T06:07:52.382Z",
    "sourceUrl": "https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf",
    "finalUrl": "https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf",
    "textHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "bytesHash": "cf624a9660dc3a1868206960f25572ee48130edc9bc3aeb4c367c5bf56f47378",
    "sourceCompleteness": "partial"
  },
  "afterUnreviewedOmissions": [
    {
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "page": 7,
      "channel": "ocr",
      "start": 18466,
      "end": 18681,
      "offsetScope": "retained-document-text",
      "documentTextHash": "e9e1392855bf1bd5d4b131c2f02225d4806759dc18fc4f1036c7ec3ccfbcb427",
      "eligibleForSupportedFacts": false,
      "reason": "OCR_UNREVIEWED_RANGE"
    },
    {
      "evidenceId": "E2a5c005b-dc40-4883-96f0-c1a532edd24c",
      "documentRunId": "114b2381-1abe-4da1-a8cd-157f989d8bbd",
      "documentId": "D04d4bfae-0910-41cd-9c4c-988b6fedd1f6",
      "page": 10,
      "channel": "ocr",
      "start": 28543,
      "end": 28732,
      "offsetScope": "retained-document-text",
      "documentTextHash": "e9e1392855bf1bd5d4b131c2f02225d4806759dc18fc4f1036c7ec3ccfbcb427",
      "eligibleForSupportedFacts": false,
      "reason": "OCR_FACTS_UNVERIFIED"
    }
  ],
  "modelRequiredToCiteReviewedSpan": false
}
```

Agent OCR span review (local evidence file, not published)

## M5-9

Final npm test exited 0: 110 tests passed, zero failures. README changes are confined to its Current milestone paragraph; CLI changes add only the M5 PDFs and OCR section.

```text

> siftwing@0.1.0-dev.2 test
> node --test tests/check.test.mjs tests/cli-commands.test.mjs tests/collections.test.ts tests/config-loader.test.mjs tests/config-runtime.test.mjs tests/console-evidence.test.mjs tests/discovery-records.test.mjs tests/discovery-service.test.mjs tests/discovery-sitemap.test.mjs tests/discovery.test.ts tests/download-budget.test.mjs tests/evidence.test.ts tests/extraction-landmark.test.mjs tests/extraction-schema.test.mjs tests/integration.test.mjs tests/m3-cancel.test.mjs tests/m3-limits.test.mjs tests/m3-page-kinds.test.mjs tests/mcp-names.test.mjs tests/platform.test.mjs tests/primegov-acquisition.test.mjs tests/research-budgets.test.mjs tests/research-lifecycle.test.mjs tests/research-outcomes.test.mjs tests/research-passages.test.mjs tests/research-records-canonical.test.mjs tests/research-records-intent.test.mjs tests/research-records.test.mjs tests/research-transports.test.mjs tests/research.test.mjs tests/transports.test.mjs tests/m4-synthesis.test.mjs tests/m4-cancel.test.mjs tests/m4-failures.test.mjs tests/documents.test.mjs

(node:33772) ExperimentalWarning: stripTypeScriptTypes is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
✔ public-tree scanner detects provider credentials without printing their values (0.8197ms)
✔ public-tree scanner detects private keys but permits credential references (0.6774ms)
✔ syntax check accepts executable native TypeScript and rejects malformed source (236.8525ms)
✔ version is local and help advertises every required product CLI verb (755.8756ms)
✔ serve starts the owned authenticated service and mcp uses that same live service (2013.4387ms)
✔ product CLI verbs dispatch exact JSON to existing authenticated operations (3564.6552ms)
✔ retained evidence search indexes late text, returns exact windows and survives restart (34.9839ms)
✔ named pinned collections retain immutable evidence identities and export offline after restart (40.0344ms)
✔ retained search locates passages using original Unicode character offsets (38.0311ms)
✔ explicit bounded TOML policies normalize without defaults, leaking path/content or mutating configuration (161.2967ms)
✔ startup TOML policy reaches shared service consumers and changes only after restart (641.4154ms)
✔ opening a matched retained source requests its original passage offset (7.2226ms)
✔ records search uses actual configured catalog and strict bounded POST, retains native provenance and downloads only selected IDs under robots (158.067ms)
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (88.0319ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (89.8803ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (61.803ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (236.6854ms)
✔ robots named agent rules block acquisition without fetching disallowed source (77.4402ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (90.1984ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (153.391ms)
✔ explicit schema completion uses the shared broker and rejects controls before acquisition (248.3653ms)
✔ PDF acquisition retains original bytes for document processing without treating binary content as source passages (60.5614ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (64.2251ms)
✔ caller schema extraction shares strict operation validation and retained evidence without network (68.1264ms)
✔ failed general discovery hands explicit Longmont intent to bounded retained sitemap candidates (149.3655ms)
✔ discovery uses Wigolo reciprocal rank fusion and deduplicates per engine (1.5923ms)
✔ document worker preserves a physical memory reserve before inference (2.2496ms)
✔ completed document search retains late-page offsets, collection scope and OCR safety without altering evidence (42.2023ms)
✔ source fixture ledger retains all page outcomes and exact UTF-16 offsets without fabricating OCR (2080.5181ms)
✔ document service requires retained original evidence and declares CPU baseline without loading models (29.5447ms)
✔ real generated mixed PDF retains every page, OCR provenance, images and exact page passages (18040.0118ms)
OCR progress import-numpy
OCR progress import-pdf
OCR progress parse-pdf
OCR progress classified
OCR progress import-docling
OCR progress convert-docling
OCR progress extracted
✔ one scanned PDF page runs the actual Docling RapidOCR ONNX CPU baseline within memory limits (15048.0585ms)
✔ abort terminates the actual native Python child and persists failed document identity (1860.5156ms)
✔ deadline terminates startup work before models can bypass its budget (1456.4029ms)
✔ service close rejects queued work and settles after active native worker termination (1867.9993ms)
✔ explicit attachment bytes are guarded, cache-checked and durably propagated through ordinary/native research (252.7435ms)
✔ evidence acquisition persists separate raw and extracted hashes and pages offline after restart (48.2114ms)
✔ evidence get and page detect modified extracted text without matching stored hash (80.9673ms)
✔ evidence rejects forged, expired, wrong-scope cursors and detects raw-byte corruption (88.221ms)
✔ primary landmark retains conditional introduction beside a larger article and table (29.495ms)
✔ deterministic schema fields require locally valid types and unique exact retained leaf bindings (53.4843ms)
✔ explicit schema completion preserves deterministic fields and bounds protocol repair, grounding and settlement (32.5193ms)
✔ real acquired Actor source becomes retained evidence and resolves after offline service restart (1658.7319ms)
{"via":"API","status":"CANCELLED","elapsedMs":1398,"lateResultChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":1430,"lateResultChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":1419,"lateResultChanged":false}
✔ M3-6 research_cancel is shared, bounded, terminal and rejects late search results (5475.252ms)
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
    "remainingMs": 7891
  },
  "privateTargetRequested": false,
  "streamClosed": true,
  "sentBytes": 1536
}
✔ M3-11 private redirects, streaming byte limits and timeouts are recorded in a bounded research result (7341.7432ms)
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
✔ M3-4 names HTTP 403, empty 200 and JS shell while continuing to retain readable evidence (354.1102ms)
{"via":"API","status":"CANCELLED","elapsedMs":8,"lateResultChanged":false,"researchChanged":false}
{"via":"CLI","status":"CANCELLED","elapsedMs":370,"lateResultChanged":false,"researchChanged":false}
{"via":"MCP","status":"CANCELLED","elapsedMs":28,"lateResultChanged":false,"researchChanged":false}
✔ M4 cancel is terminal within 5 seconds through API CLI MCP; late output cannot change it (1779.8631ms)
{"case":"down","status":"FAILED","failure":"GATEWAY_UNAVAILABLE","researchChanged":false,"dispatched":1}
{"case":"401","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","researchChanged":false,"dispatched":1}
{"case":"budget","status":"FAILED","failure":"PROMPT_BUDGET","researchChanged":false,"dispatched":0}
{"case":"malformed","status":"FAILED","failure":"MALFORMED_MODEL_OUTPUT","researchChanged":false,"dispatched":2}
{"case":"timeout","status":"TIMED-OUT","failure":"TIMEOUT","researchChanged":false,"dispatched":1}
{"case":"401 during first route registration","status":"FAILED","failure":"GATEWAY_UNAUTHORIZED","crashed":false}
✔ M4 gateway down, 401, prompt budget, malformed output and timeout are named and preserve M3 (290.3733ms)
✔ M4.1 admits a plain sentence with an exact quote and withholds failed rules (11.8449ms)
ℹ {"answer":"The Council meets on Tuesdays at 7pm.","quote":"Council 😊 meets on Tuesdays at 7pm.","withheld":[{"text":"The Council meets on Tuesdays at 9pm.","quote":"Council 😊 meets on Tuesdays at 7pm.","passageId":"P1","status":"WITHHELD","reason":"FACTS_NOT_IN_QUOTE","missingFacts":["9pm."]},{"text":"Agendas are published online.","quote":"Agendas are published online.","passageId":"unknown","status":"WITHHELD","reason":"QUOTE_NOT_FOUND"},{"text":"Agendas are published online.","quote":"Agendas are published online.","status":"WITHHELD","reason":"NO_CITATION"}]}
✔ M4.1 all-withheld output is empty with an explicit reason (1.1777ms)
✔ M4.1 does not shorten a claim to evade the 150-word answer limit (1.8577ms)
✔ M4.1 uses the specified normalization for times dates and dollar amounts (1.0251ms)
✔ M4.1 checks capitalized names against quote source title and question (0.8963ms)
✔ M4.1 preserves numeric signs and checks a capitalized name after a numeric first word (1.0143ms)
ℹ {"signedAmount":"FACTS_NOT_IN_QUOTE","nameAfterYear":"NAMES_NOT_IN_CONTEXT"}
✔ M5 admits question fact context while withholding unrelated fact tokens (0.7856ms)
✔ M5 gateway document calls use cited-sentence admission; other routes and enhancements retain the main path (0.3309ms)
✔ real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls (378.5357ms)
✔ prefixed direct search cancellation reaches actual fixture work through HTTP and stdio (831.1169ms)
✔ documented extract/research/status/cancel verbs dispatch their shared operations without native work (87.1849ms)
✔ real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP (1022.9446ms)
✔ Actor registry is persistent across restart (52.4887ms)
✔ Actor run refuses changed source revision (42.0708ms)
✔ native Actor registration rejects unsupported runtime settings and secrets (25.8888ms)
✔ a pending webhook survives restart and retries the same delivery to a real receiver (3462.9828ms)
✔ forced supervisor death stops live Actor and its child, restart marks interrupted run (1241.7665ms)
✔ abort and timeout stop live Actor and its child without late writes (4857.8727ms)
✔ schedule fires once and webhook outbox retries after restart (504.7038ms)
✔ schedule disables across restart, skips overlapping work and atomically retains pending dispatch (1188.6286ms)
✔ real Apify Actor persists dataset, records and task after restart (494.4822ms)
✔ PrimeGov schedule records retain bytes, explicit dates and document relationships; empty and malformed are distinct (95.5254ms)
✔ PrimeGov portal HTML stays partial even when menu and form text are long (76.6637ms)
✔ research collector does not fetch when all remaining fetch budget is reserved for another requirement (55.9861ms)
✔ unexpected restart conservatively expires elapsed deadline without new network work (65.7417ms)
✔ research refuses requirement support referencing absent retained evidence (34.0026ms)
✔ research resumes after shutdown with prior acquired evidence and physical pause/cancel (140.5824ms)
✔ research active deadline budget persists across pause and resume (3056.0526ms)
✔ direct Platform close physically interrupts active research before closing its shared database (43.8331ms)
✔ generic year-end document relation persists from the current parent when download exceeds the bound (72.807ms)
✔ generic collector follows ordinary documents without specializing page headings into legal searches (64.1783ms)
✔ document follow-through uses remaining allowance and traverses generic portal attachment links (182.4397ms)
✔ partial sitemap discovery stays PARTIAL even when the acquired page satisfies its requirement (45.6468ms)
✔ attachment discovery uses the exact new acquisition rather than an older same-URL record (59.2701ms)
✔ seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts (51.5792ms)
✔ partial source matching all requirements remains PARTIAL (47.4296ms)
✔ repeated failing discovery does not evade the physical search-call budget (45.5862ms)
✔ explicit seed source is acquired before ranked alternatives consume the fetch budget (47.9844ms)
✔ requirement tracks preserve explicit question context for municipal discovery (2.7683ms)
✔ research passage offsets match retained source after trimming whitespace (1.0605ms)
✔ research uses generic planning unless legal mode is explicitly requested (1.4599ms)
✔ bounded passages retain complete Markdown destinations and do not clip links at the character budget (1.017ms)
✔ paragraph context preserves conditional openings and later authority facts within existing bounds (0.3128ms)
✔ collector-canonical native URL resolves only its pinned record identity and preserves the native download route (9.6927ms)
✔ meeting and agenda discovery does not become a proceedings-only records search (2.2586ms)
✔ bounded research selects catalogue-confirmed native records, retains PDF/provenance offline and preserves failed discovery gaps (162.0526ms)
✔ HTTP discovery operations dispatch to the shared service and enforce enum/integer bounds (163.947ms)
✔ HTTP research controls share durable runs and return honest partial packets (78.4719ms)
✔ real MCP exposes discovery/research and sends invalid inputs as tool errors (87.0779ms)
✔ named collections retain searchable evidence and export it offline across the same HTTP contract (64.3463ms)
✔ MCP cancellation aborts direct discovery work rather than merely dropping the caller response (87.6382ms)
✔ real reused discovery/research services expose full retained evidence through HTTP and MCP offline (147.6783ms)
✔ generic default question preserves late named subject within the query character allowance (3.4029ms)
✔ generic research query preserves custom requirement after a long question and unrelated context (1.9192ms)
✔ research surface tokens prevent substring navigation from consuming the only acquisition (99.294ms)
✔ research persists shared runs, captures full evidence and exports exact supported passages without synthesis (88.4264ms)
✔ HTTP enforces auth/origin, validates arguments and exposes console without secrets (542.5627ms)
✔ HTTP Actor execution returns persistent dataset and abort controls same run (1269.3433ms)
✔ real MCP SDK initialization, tools/list, calls and errors over Streamable HTTP (75.2493ms)
✔ HTTP evidence import preserves raw bytes and signed offline pagination (60.8643ms)
✔ HTTP Actor fetch imports actual source bytes into retained evidence automatically (593.1457ms)
✔ real MCP SDK stdio proxy and CLI access the same authenticated platform (741.8288ms)
ℹ tests 110
ℹ suites 0
ℹ pass 110
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 41112.0291

```

All final-suite recorded PIDs were verified absent with Get-Process. The final recorded server PID 19700 was stopped and verified absent. Read-only final process inventories:

```json
{
  "nodeAppsServer": [],
  "pythonDocumentsVenv": [],
  "pythonDocumentsWorker": [],
  "checkedAt": "2026-10-13T06:39:23.8943364Z"
}

```

Retained work/m5-data: 66647998 bytes (63.560 MiB). Minutes used at final recording: 48.66. M3 scratch, private Python runtime and model artifacts were not deleted or upgraded. No push or merge.
