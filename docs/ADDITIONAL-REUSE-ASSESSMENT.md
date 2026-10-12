# Additional source candidates

Assessment: 11 October 2026. These are inspected candidates, not integrated or runtime-certified Siftwing capabilities. Wagalo, Wigolo and Crawlee Cloud remain the primary foundations.

## TextFlowKit

Inspected the clean local checkout, commit `4bd8c281a6911182c0fde76f57e0e65e72e3c56d`, package metadata, developer manual, canonical transcript model, submission contract, and HTTP routes. Source: https://github.com/scottconverse/textflowkit . License: Apache-2.0.

TextFlowKit is a strong optional acquisition worker for audio/video evidence: meetings, interviews and source recordings. Its real core exposes one submission contract through CLI, Python, MCP and HTTP; canonical transcripts contain timestamped segments and optional word timings. Job status, cancellation, resume, transcript search, paging and export already exist.

Recommended seam: a bounded Siftwing worker submits an explicitly selected file/URL and engine through the documented CLI or authenticated HTTP service, records the external job identity, and imports the resulting transcript with segment time ranges, source identity, engine and uncertainty. Retain transcription output separately from interpretation. Timestamped audio citations require extending the evidence locator contract beyond text offsets/page numbers. Do not describe a transcript as verified meeting action without checking the source.

The default documented Whistle engine is CPU-only; optional Whisper routes have their own dependencies. The current source has separate developer and production profiles, so an HTTP integration must deliberately configure its authentication rather than infer it from loopback binding. No transcription, installation, model loading or environment changes were performed in this assessment. It does not supply the required document OCR pipeline.

## Reddit search and Redlib

Inspected the installed reddit-search skill, access/schema reference, deterministic `reddit_extract.py` source, repository layout and MIT license. Source: https://github.com/scottconverse/reddit-search-redlib .

Recommended reuse: the existing RSS/Redlib URL construction and parser, normalized thread/comment records, canonical Reddit permalinks, coverage warnings and pacing rules. The parser uses Python's standard library and performs no network access, making it a small worker seam behind Siftwing's controlled acquisition layer. RSS discovery and optional configured Redlib enrichment remain separate paths. Do not install/start Redlib merely to parse a saved result or automatically rotate public instances.

Preserve reported/retrieved comment counts, missing parent/depth fields, removed-content markers, retrieval date and source adapter. RSS excerpts are partial source coverage; popularity does not establish factual support. A live-content gate and explicit per-host pacing are required before advertising this as integrated. No Reddit request or Redlib lifecycle change occurred in this assessment.

## Development and release tools

The following public repository READMEs were read from their source repositories. Their claims are source-level observations; Siftwing execution remains unverified until the corresponding tool is run against this project.

| Candidate | Useful Siftwing seam | Appropriate stage |
|---|---|---|
| [tampercheck](https://github.com/scottconverse/tampercheck) | Diff review for deleted/skipped/focused tests, forced success, hollow assertions and swallowed errors. A useful supplement to behavioral testing. | Current implementation reviews; no global hook changes needed. |
| [deterministic-detector](https://github.com/scottconverse/deterministic-detector) | Randomized Python tests, pollution detection, advisory mutation reports and code-graph blast-radius analysis. Its pytest features do not automatically cover Node tests. | When document/Python workers enter the build. |
| [prover](https://github.com/scottconverse/prover) | Reconcile release assets, independently hash files and produce manifest-backed acceptance packets. Its README explicitly excludes installation and UI journeys. | Packaged release artifact gate. |
| [installer-ci](https://github.com/scottconverse/installer-ci) | Actual build/install/launch/upgrade/uninstall verification after an installer exists. No-installer detection can yield a no-op, so configure an explicit installer type and inspect the executed legs. | Windows packaging qualification. |
| [codex-factory](https://github.com/scottconverse/codex-factory) | Owned worker cleanup, budgets and invocation receipt patterns. Its automatic worker/model selection is not an appropriate research-model residency policy. | Selected source patterns for the later broker; no silent model selection. |
| [civic-scanner](https://github.com/scottconverse/civic-scanner) | Civic source classification and falsification/checking fixtures. Its editorial workflow should stay outside the generic research planner. | Optional civic research policies and quality cases. |

## Recommended integration order and acceptance gates

1. Finish the current Wagalo/Wigolo research slice and its real console journey. Use tampercheck during review after checking its actual command and report contract.
2. Add Reddit as an optional acquisition adapter using the existing parser first. Reuse Siftwing's fetch controls, retained bytes, cancellation and evidence identity. Preserve Reddit pacing across jobs. Qualify one real RSS result and, when configured, one real Redlib thread; record missing comments and blocked upstreams explicitly.
3. Add TextFlowKit as an optional media worker after the document worker boundary is established. Keep its core and engine environments independent; add only submission, lifecycle reconciliation, transcript import and timestamp locators in Siftwing. Qualify a real recording, an exact time-range citation, cancellation, restart and an offline retained transcript export.
4. Apply deterministic-detector to Python workers when they exist. At packaging time use prover for artifact integrity and installer-ci for actual installer journeys, with each tool's coverage recorded separately.

These are proposed seams and gates, not completed integrations or added mandatory baseline dependencies. The three foundations remain primary. Record exact source commits, paths and notices if any candidate is actually imported. Tools installed for Siftwing must stay local to its project/environment and preserve existing applications.
