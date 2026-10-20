# Third-party source notices

Siftwing reuses selected source from three projects. Exact source paths, commits,
source hashes, destinations, and modifications are in `third-party/imports.json`.

## Wagalo

Copyright (C) 2026 Wagalo contributors. Selected retained-evidence, cursor, paging,
storage and MCP lifecycle code/patterns are used under AGPL-3.0-or-later.
The upstream license and NOTICE are preserved in `third-party/licenses`.
Wagalo was an independent implementation; Siftwing does not describe it as a Wigolo fork.
Only selected reusable source is published, with a fresh Siftwing history.

## Wigolo

Selected reciprocal-rank-fusion implementation from KnockOutEZ/wigolo,
AGPL-3.0-only. The upstream license is preserved in `third-party/licenses`.
Its algorithm is exercised through Siftwing's discovery adapter.

The offset-aware `splitIntoPassages` function from `src/search/highlights.ts`
is also reused verbatim at commit da59eee72ee5e6c6a79a290e9c0f6d3720588711.
A local bounded-block adapter supplies context repair after Wagalo passage
selection; exact source selection and destination hashes are in the import inventory.

## Crawlee Cloud

Copyright (c) 2025 Crawlee Cloud. Selected Actor/run/schedule/webhook schemas and
webhook-template implementation are used under the MIT license.
The complete upstream MIT notice is preserved in `third-party/licenses`.

## Dependencies and fixture

The official Apify SDK and MCP SDK are dependencies, with their original package
licenses retained in their distributions. The Actor fixture uses the official SDK;
it is not a copy of a proprietary Actor. Lockfile dependency versions are part of
the reproducible development checkout. Additional code/assets require their own
inventory entries before integration.

## Browser runtime dependencies

Playwright Core1.62.1 is Apache-2.0; its complete license is retained at `third-party/licenses/Playwright-Apache-2.0.txt`. Koffi3.2.1 is MIT; its complete notice is retained at `third-party/licenses/Koffi-MIT.txt`. Browser containment and DOM settling source attribution is recorded in `packages/browser/source-origins.json`.

## Persistent configuration

The configuration loader reuses Wigolo's attributed TOML parsing block, pinned at da59eee72ee5e6c6a79a290e9c0f6d3720588711, under AGPL-3.0-only. Exact source and target hashes are in `packages/config/source-origins.json`. Its existing parser dependency is pinned to `@iarna/toml`2.2.5 (ISC); the complete notice is retained at `third-party/licenses/Iarna-TOML-ISC.txt`.

## Directional OCR adaptation

The CPU document worker adapts Docling2.137.0's MIT-licensed OCR conversion loop and reuses RapidOCR3.10.0's Apache-2.0 crop, classifier, filtering and native sorting contracts. Source attribution, actual installed-file hashes and canonical target hashes are recorded in packages/documents/source-origins.json and third-party/imports.json. These pins identify installed distribution bytes; repository-commit equivalence is not claimed. Complete notices are retained in third-party/licenses/Docling-MIT.txt and third-party/licenses/RapidOCR-Apache-2.0.txt. The adapter retains direction metadata from the existing inference and preserves original text/geometry; it does not introduce another OCR engine or inference pass.

## Bundled XERJ local search

The CPU document worker also bundles the unmodified Microsoft C++ 14.44.35211 x64 `msvcp140.dll`, `msvcp140_1.dll`, `msvcp140_atomic_wait.dll`, `vcruntime140_threads.dll` and `vcruntime140.dll`, needed by ONNX Runtime, Torch and XERJ on clean Windows. They are loaded from the application's own directory without a system installation. Their original Microsoft license and exact official-download/file hashes are retained in `packages/documents/vendor/vc-runtime/LICENSE.rtf` and `release.json`.

XERJ v1.0.0-rc.96 is redistributed as an unmodified Windows x64 executable under Apache-2.0. Source: https://github.com/xerj-org/xerj/tree/v1.0.0-rc.96. License: `packages/search/vendor/LICENSE-XERJ`. The executable and official archive hashes are pinned in `packages/search/xerj-release.json`. The application packager verifies the binary before including it.

The Related sources Actor bundles unmodified sentence-transformers/all-MiniLM-L6-v2 assets (Apache-2.0), revision1110a243fdf4706b3f48f1d95db1a4f5529b4d41, for XERJ's local Candle backend. Model card and Apache license are retained under `packages/search/vendor/minilm`; every asset hash is pinned in `packages/search/minilm-release.json` and verified by the runtime and packager. Source: https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41. No document or query text is sent to that host during use.
