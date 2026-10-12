# PDF acquisition and CPU document verification — 2026-10-12

Source acquisition now retains bounded PDF originals for the document worker instead of rejecting them. Retained PDF bytes are not decoded into source passages: extracted text remains empty, completeness partial and `DOCUMENT_REQUIRES_EXTRACTION` visible until document processing. Existing robots, public-address guards, body limits, conditional cache and raw-byte evidence storage are reused. A PDF MIME type with no PDF signature is rejected. A PDF signature takes precedence over a misleading text content type. No new dependency was added.

The acquisition limit remains the existing 2,000,000 bytes. Larger documents return the existing explicit byte-limit failure; direct retained-evidence import supports the document worker's separate 50 MB bound. This slice does not prove full large-document retrieval or automatic OCR during research.

## Real CPU extraction

Exact command: `node --test --test-concurrency=1 --test-name-pattern='real generated mixed PDF' tests/documents.test.mjs` (native Windows execution).

The installed Docling/RapidOCR ONNX CPU runtime processed the existing generated four-page corpus, including text, scan, mixed and deliberately blank pages. The check verifies retained page outcomes/images, separate embedded/OCR channels, and exact passage offsets. This controlled corpus is not the frozen quality benchmark or a semantic correctness certificate.

```text
✔ real generated mixed PDF retains every page, OCR provenance, images and exact page passages (41576.9498ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 41703.6389
```

## Acquisition regression evidence

### Baseline

Exact command: `node --test --test-concurrency=1 tests/discovery-service.test.mjs` (native Windows execution).

```text
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (29.9535ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (27.9921ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (24.6167ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (190.9097ms)
✔ robots named agent rules block acquisition without fetching disallowed source (18.6889ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (18.5897ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (75.7349ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (24.0678ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 811.1979

```

### Behavioral RED

Exact command: `node --test --test-concurrency=1 --test-name-pattern='PDF acquisition' tests/discovery-service.test.mjs` (native Windows execution).

```text
✖ PDF acquisition retains original bytes for document processing without treating binary content as source passages (29.7948ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 456.7563

✖ failing tests:

test at tests\discovery-service.test.mjs:55:1
✖ PDF acquisition retains original bytes for document processing without treating binary content as source passages (29.7948ms)
  AssertionError [ERR_ASSERTION]: PDF original must reach retained document evidence
      at TestContext.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/tests/discovery-service.test.mjs:60:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

```

### GREEN

Exact command: `node --test --test-concurrency=1 tests/discovery-service.test.mjs` (native Windows execution).

```text
✔ HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage (37.142ms)
✔ named engine adapters search sequentially and signed pages survive offline restart (37.6831ms)
✔ explicit engine order is preserved and Wikipedia is an opt-in entity signal (25.237ms)
✔ one request per host is active and conditional refresh preserves original evidence identity (192.9482ms)
✔ robots named agent rules block acquisition without fetching disallowed source (19.5928ms)
✔ strict source guards reject private normalized IPv6 and redirect credentials before network (17.2093ms)
✔ cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written (73.2485ms)
✔ PDF acquisition retains original bytes for document processing without treating binary content as source passages (20.039ms)
✔ fetch retains original bytes and full text before excerpts; extraction reads retained source offline (30.8122ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 853.1138

```

Source files read before modification: packages/discovery/service.ts and tests/discovery-service.test.mjs. Existing acquisition tests were retained; one meaningful PDF regression was added. No LLM, provider request, shared service restart or publishing occurred in these checks.

