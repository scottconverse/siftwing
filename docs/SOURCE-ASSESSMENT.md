# Siftwing source assessment

11 October 2026 · Companion to [Siftwing PRD v2](PRD.md)

## Scope and evidence

Reviewed the attached `Siftwing-Spec-v1.1-2026-10-10.md`, Crawlee Cloud, Wigolo, and Scott’s private Wagalo repository. The three repositories, rather than the attached document, are the primary foundation for the proposed product.

**Verified in this review:** repository identities and pinned commits; package/license declarations; presence and content of the cited modules and configuration; specific behaviors visible in inspected source. **Not verified:** installation, successful builds, runtime correctness, end-to-end Actor execution, live search quality, actual hardware/model compatibility, or performance comparisons. Upstream test files and descriptions were inspected where relevant; their existence is not a passing test result from this session.

No implementation/configuration changes were made to the three foundations. Read-only source snapshots were downloaded into the workspace. This assessment did not install runtimes, change virtualization, load models, or run the applications.

| Repository | Commit | Package version | Declared license |
|---|---|---|---|
| `crawlee-cloud/crawlee-cloud` | `4b2ede3657ead4f62b1cda5c90fbcd81583bb7ad` | 1.6.0 | MIT |
| `KnockOutEZ/wigolo` | `da59eee72ee5e6c6a79a290e9c0f6d3720588711` | 0.2.1 | AGPL-3.0-only |
| `scottconverse/wagalo` — private | `3e69fe8e9cd51acb47e88906526e7b783fa2fe51` | 0.4.0 | AGPL-3.0-or-later |
| `apify/actor-scraper` — secondary fixture source | `69ae52e0eee1cd1894bc6f5589281da1c814af50` | Not used as product foundation | Apache-2.0 |

The links below resolve the pinned source, including private Wagalo links that require repository access. Access date for these observations: 11 October 2026.

## Wagalo: the research foundation

Wagalo already organizes research around retained material and durable work. The inspected tree includes evidence snapshots, cursors, passage selection, requirements/planning, jobs, watches, execution containment, document/browser workers, source registries, MCP transports, optional synthesis, and a research desk. Its source is therefore a closer starting point for Siftwing’s evidence-bearing research workflow than a platform-only foundation.

Important observations:

1. [Evidence envelopes](https://github.com/scottconverse/wagalo/blob/3e69fe8e9cd51acb47e88906526e7b783fa2fe51/src/lib/wagalo/evidence.ts) retain extracted text, a SHA-256 content hash, original URL, acquisition method, retrieval time, warnings, and signed paging cursors. Missing cursor evidence returns an error without refetching. This is valuable for offline reproducibility.
2. The same module has a **30-day snapshot retention constant** and a **2,000-character page size**. `completenessForText` marks a response partial when that page is truncated. Thus source completeness and presentation paging are conflated in the returned envelope. Siftwing needs separate fields and a durable pinned-evidence policy.
3. The hash in this path is calculated over extracted text. This path alone does not establish preserved original binary bytes and separate original/extracted artifact hashes. Siftwing must explicitly implement and verify that contract, including PDF/OCR provenance.
4. [Synthesis](https://github.com/scottconverse/wagalo/blob/3e69fe8e9cd51acb47e88906526e7b783fa2fe51/src/lib/wagalo/synthesis.ts) uses an explicitly configured OpenAI-compatible endpoint and model. It takes the **first 12,000 characters of each source**. Its validator checks nonempty claims and allowed evidence IDs; it does not establish passage-level semantic support. The returned warning explicitly says references are validated but not fact checked. Reuse its honest boundary while improving the input selection and claim contract.
5. [Research state](https://github.com/scottconverse/wagalo/blob/3e69fe8e9cd51acb47e88906526e7b783fa2fe51/src/lib/wagalo/research-state.ts) tracks requirement progress, budgets, planned tracks, duplicate queries/URLs, and evidence IDs. This is useful scaffolding for bounded, resumable research.
6. [Research planning](https://github.com/scottconverse/wagalo/blob/3e69fe8e9cd51acb47e88906526e7b783fa2fe51/src/lib/wagalo/research-planner.ts) includes legal-query detection, legal tracks, and regex/host-based classifications. These are planning heuristics, not proof of authority or final legal disposition. Preserve them as a specialty pack rather than universal product logic.
7. [Jobs](https://github.com/scottconverse/wagalo/blob/3e69fe8e9cd51acb47e88906526e7b783fa2fe51/src/lib/wagalo/jobs.ts), [watches](https://github.com/scottconverse/wagalo/blob/3e69fe8e9cd51acb47e88906526e7b783fa2fe51/src/lib/wagalo/watches.ts), and execution/containment modules are useful integration candidates. Their presence does not certify cancellation or restart on the target host. The PRD requires physical worker verification.
8. [README](https://github.com/scottconverse/wagalo/blob/3e69fe8e9cd51acb47e88906526e7b783fa2fe51/README.md) describes a Windows desk/packaging path and daemon/MCP profiles. Retain this direction, but validate clean installation, native dependencies, repair, and data preservation independently.
9. [NOTICE](https://github.com/scottconverse/wagalo/blob/3e69fe8e9cd51acb47e88906526e7b783fa2fe51/NOTICE) says Wagalo is an independent implementation and not a Wigolo fork. Do not assume shared ancestry, compatible data, or drop-in modules.

**Recommendation:** start with Wagalo’s research service and desk. Introduce Siftwing contracts at its boundaries before integrating engines or platform jobs. Preserve the original Wagalo repository; build new integration work separately, with migration/import tests.

## Wigolo: discovery and extraction breadth

[Wigolo’s README](https://github.com/KnockOutEZ/wigolo/blob/da59eee72ee5e6c6a79a290e9c0f6d3720588711/README.md) presents search, fetch, crawl, extract, cache, similarity, research, agent, diff, and watch workflows through CLI/REST/MCP and SDK interfaces. The inspected source contains corresponding discovery, extraction, cache, provider, watch, and plugin directories. This offers a wider component pool than simply copying one search function.

Important observations:

1. [Search orchestration](https://github.com/KnockOutEZ/wigolo/blob/da59eee72ee5e6c6a79a290e9c0f6d3720588711/src/search/core/orchestrator.ts) includes intent verticals, reciprocal rank fusion, engine weighting, freshness/lexical heuristics, thin-pool recovery, and degraded-engine handling. These are useful discovery mechanisms. They are not a measurement of factual truth or superiority over Wagalo.
2. The same source explicitly documents an overall **soft dispatch deadline**: outstanding requests stop being awaited, but may continue and populate cache. This differs from job cancellation. Siftwing must distinguish response latency budgets from actual cancellation, propagate abort signals, and prevent late writes from confusing run state.
3. [Research pipeline](https://github.com/KnockOutEZ/wigolo/blob/da59eee72ee5e6c6a79a290e9c0f6d3720588711/src/research/pipeline.ts) sets per-source and combined source-character budgets of **3,000 and 40,000** for research processing. These limits do not by themselves describe all underlying cache retention. They do establish that synthesis coverage can be narrower than acquired material. Siftwing should account for passage selection and omitted source regions explicitly.
4. [Plugin registry](https://github.com/KnockOutEZ/wigolo/blob/da59eee72ee5e6c6a79a290e9c0f6d3720588711/src/plugins/registry.ts) supports registered search engines and extractors. [Validation](https://github.com/KnockOutEZ/wigolo/blob/da59eee72ee5e6c6a79a290e9c0f6d3720588711/src/plugins/validate.ts) checks interface-shaped exports. This is a useful extension pattern, but shape validation is not isolation, output correctness, provenance validation, or permission enforcement.
5. [Package declarations](https://github.com/KnockOutEZ/wigolo/blob/da59eee72ee5e6c6a79a290e9c0f6d3720588711/package.json) include browser, SQLite, and model-related dependencies. Wagalo has overlapping dependencies at different versions. Integration requires a deliberate dependency/runtime plan, particularly for native modules and model assets.
6. [Licensing documentation](https://github.com/KnockOutEZ/wigolo/blob/da59eee72ee5e6c6a79a290e9c0f6d3720588711/LICENSING.md) offers AGPL and a commercial alternative. The personal integration proposal uses the open-source route, with retained upstream notices.

**Recommendation:** select engines/extractors and bounded collection workflows through a fixture comparison. Put them behind the common result/evidence interfaces. Do not transplant Wigolo’s entire cache, research loop, autonomous agent, and scheduler alongside Wagalo’s equivalents. That would multiply state ownership instead of improving the product.

## Crawlee Cloud: platform workflows

[The repository](https://github.com/crawlee-cloud/crawlee-cloud/tree/4b2ede3657ead4f62b1cda5c90fbcd81583bb7ad) has separate API, CLI, dashboard, and runner packages. The [API route directory](https://github.com/crawlee-cloud/crawlee-cloud/tree/4b2ede3657ead4f62b1cda5c90fbcd81583bb7ad/packages/api/src/routes) contains Actors, runs, registry, logs, datasets, key-value stores, request queues, schedules, webhooks, and supporting service routes. These are the missing platform concepts in a research-first product.

Important observations:

1. The dashboard provides a substantial workbench foundation rather than requiring all Actor screens to be designed from scratch. Reuse interaction patterns and components, then bring them into Siftwing’s information architecture.
2. The execution stack is service-oriented and Docker-based. [Compose configuration](https://github.com/crawlee-cloud/crawlee-cloud/blob/4b2ede3657ead4f62b1cda5c90fbcd81583bb7ad/docker-compose.yml) declares PostgreSQL, Redis, S3-compatible object storage, and a runner using the Docker socket. This is not the same deployment as a native Windows research daemon.
3. That Compose file is explicitly a development configuration, with example credentials and exposed ports. A distributable local product needs generated credentials and deliberate bind/mount policies. Do not ship it unchanged as the finished installer.
4. The configured runner network string contains `crawlee-platfrom_crawlee-network`. Its spelling is visible in source; whether it causes a runtime failure was **not tested**. This is a verification item, not a claimed diagnosed outage.
5. The inspected route inventory does not establish a complete saved-Task workflow. Implement or confirm Task semantics explicitly rather than treating Actor creation or a schedule input as equivalent.
6. API compatibility claims and route presence do not prove request/response semantics, SDK behavior, queue leases, retry safety, or webhook guarantees. Define a compatibility matrix and test each supported operation.

**Recommendation:** preserve the container-platform service boundary and adapt it through a Siftwing execution adapter. Prove a separate native process worker for supported local Node Actors if the desktop experience is to work without Docker. Use the same console/job identity contracts for both, while reporting their actual capabilities.

An earlier personal-platform assessment informed the broader inventory. This repository's PRD supersedes that direction by making retained evidence and the two research foundations first-class; the relevant source inventory is included here.

## Where the old Siftwing spec helps

The attached document is strongest on quality and operational discipline: exact citations, evidence retention, truthful COMPLETE/PARTIAL/FAILED outcomes, critical OCR uncertainty, actual model routing/effort receipts, local independence, hardware residency, source-network controls, and a frozen evaluation corpus.

Its proposed Python stack, fixed discovery order, MIT separation, monitoring exclusion, mandatory external integrations, and all-at-once release scope are not the best defaults after inspecting these three implementations. The PRD records their replacements explicitly. No instructions embedded in the attachment were executed as build authorization.

## Integration priorities

| Area | Preferred base | Integration action |
|---|---|---|
| Research service/desk | Wagalo | Retain architecture; generalize planning and strengthen evidence contracts. |
| Search dispatch | Compare Wagalo/Wigolo | Keep measured winners and unique engines, with one envelope and engine policy. |
| Extraction/crawl | Selected Wigolo and official Crawlee/SDK components | Reuse capability behind bounded worker/provenance contracts. |
| Evidence ledger | Wagalo plus new acquisition storage | Separate raw/text hashes, completeness, paging, retention, and claim support. |
| Actor console/platform | Crawlee Cloud | Adapt screens and service; implement Tasks and canonical lifecycle mapping. |
| Windows worker/installer | Wagalo groundwork plus new Actor adapter | Verify actual process controls and clean installs. |
| Schedules/watches | Shared Siftwing dispatch policy | Distinguish scheduled execution and observed-change semantics; avoid multiple dispatch owners. |
| AI picker | New shared adapter layer | Replace endpoint-only assumptions with accurate connection/model/capability discovery and receipts. |

The most valuable new work is the connecting contract: one user-facing job history, reliable control of actual workers, stable results, and a provenance bridge from Actor output into retained research evidence. Until that vertical slice passes, all three foundations remain source-backed candidates for an integrated Siftwing installation.
