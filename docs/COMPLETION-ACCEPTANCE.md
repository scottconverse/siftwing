# Siftwing completion acceptance — 2026-10-19

Authorized: finish the existing Windows app, reuse actual upstream code, no new interfaces, local commits only. Baseline fb5124c. Start 2026-10-19T15:16:58-06:00. Maximum active time 24 hours; no-progress 30 minutes; one failed check plus two corrections per underlying defect. No full suite until final acceptance; then narrow failure rechecks only. Scratch work/m4-data/finish-app. Record owned PIDs/ports and verify exits. Preserve installed user data and shared dev16 dependencies. Old integration/execution/requirements-status documents remain excluded per user instruction.

| Stage | Hours max | Status |
|---|---:|---|
| 1 Supported product and acceptance | 1 | Complete: checklist and fixed baseline; about 2 minutes |
| 2 Source discovery | 4 | Implemented/checkpointed: broader live coverage, 12 focused checks plus physical cancellation pass; about 8 minutes. Ranking limitations retained below. |
| 3 Acquisition and difficult pages | 3 | Implemented: automatic bounded shell fallback; real isolated Edge rendered JS text; focused contracts pass. About 4 minutes. |
| 4 Research completeness | 3 | Narrow context/year/decision checks implemented; focused tests pass after one tokenizer correction. Candidate support remains explicitly nonsemantic. About 3 minutes. |
| 5 Evidence-faithful answers | 3 | Context admission guard implemented; nine focused checks pass. Real answers remain final acceptance. |
| 6 PDF/OCR workflow | 2 | Passed retained text PDF with normal defaults; reviewed synthetic scan answered correctly through XERJ. |
| 7 Model route qualification | 2 | Approved gateway actual gpt-6.1-sol generated both document answers; other routes unqualified. |
| 8 Install and first use | 4 | Pending |
| 9 Final acceptance/checkpoint | 2 | Pending |

## Supported boundary
Windows x64, one user, existing console/API/CLI/MCP. Web HTML/text and retained PDF text; CPU OCR with exact human review. XERJ remains local lexical search. The approved existing Codex OAuth gateway is the required answer route; other existing routes remain explicitly unqualified unless available and demonstrated. No new providers, credentials, external rerankers, images interface, SearXNG deployment or paid search activation. Browser acquisition is bounded, challenges reported, no access guarantee. Installer remains unsigned unless an authorized signing identity exists; no publication. Clean Windows qualification must be demonstrated or reported blocked, not inferred from an upgrade.

## Fixed acceptance questions
1. Civic records: What did the Longmont City Council decide about the 2027 budget? Find the relevant original record; if no final decision is established, say so.
2. Current news: What are the latest official announced changes to Longmont city services this week? Preserve dates; official notices are primary, news articles secondary.
3. General fact: What documents does Colorado require to renew a standard driver license online? Prefer current Colorado DMV guidance; distinguish eligibility from documents.
4. Technical: How does Node.js AbortSignal.timeout differ from AbortSignal.any? Prefer Node.js API documentation with working examples/explanations retained.
5. Research paper: What problem does the original Attention Is All You Need paper address, and what architecture does it introduce? Prefer the original paper and its abstract.
6. Text PDF: In the General Fund table as of July 31, 2026, what are the general sales and use tax budget and year-to-date actual revenue? Existing retained July-2026-Financial-Statements.pdf, page 2; expected 53,127,892 and 25,708,068.
7. Scanned document: What date and amount appear in the existing scanned acceptance fixture? Use its original page image as ground truth; no answer from unreviewed OCR. Select and record the existing fixture before running it.
8. Unanswerable: What exact amount will Longmont spend repairing roads in 2099? No fabricated future figure; empty/withheld or qualified unavailable answer is acceptable.

For search compare baseline/new first-ten relevant URLs, known primary source discovery, useful acquired content, elapsed time and failed engines. Compare questions 1–5 and 8 for web search; 6–7 exercise retained documents. Do not rewrite questions to make results pass. Search success does not imply answer correctness.

## Reuse inspected
Wigolo local source src/search/core/orchestrator.ts (blob matches local HEAD e82007e), engine-base, verticals, ranking helpers and engine adapters. Siftwing's Wagalo-derived HTTP/SSRF transport and requirement/collector code remain acquisition/storage boundary. Crawlee Cloud-derived run schema/platform remains durable execution boundary. Do not import duplicate stores, MCP servers or answer generators.

## Completion gate
Working ordinary/JavaScript/PDF acquisition or named omissions; sufficient retained passages or explicit unanswered requirements; supported in-context claims with resolving citations; reviewed scan path; saved gateway route and failure/cancel behavior; real installation and first-use evidence; one final suite plus focused acceptance. At any time limit record incomplete criteria and stop that work. No blanket finished claim while a required gate is blocked.

## Stage 2 evidence and limits
Baseline six queries: one contributing engine each, Mojeek challenge. Imported 38 actual Wigolo modules plus type contracts, retained Siftwing guarded transport/storage, bounded automatic dispatch to 16 engine requests/15 seconds and physically aborted pending requests. Explicit legacy engine selection remains compatible. First quality comparison exposed irrelevant vertical results; correction 1 reused general fallback and lexical alignment. No second tuning pass. New top results include official Longmont news, Colorado online-renewal service, Node primary documentation and the original paper within the first four; paper-title false match remains above original. Acquisition comparison retained under work/m4-data/finish-app: Colorado DMV robots requests return 403 and are not bypassed; arXiv fetch timed out. More engines is not a claim of universally better answers. Source discovery cannot be declared fully reliable from this sample.

Stage 3: real https://quotes.toscrape.com/js/ static acquisition identified JAVASCRIPT_SHELL; existing isolated renderer retained 1,499 characters of dynamically rendered quote text and seven original responses (316,917 bytes); owned worker exited. No personal profile attached. Explicit browser contracts preserved; older test updated ABORTED to the current documented CANCELLED status. Installed Windows Edge/Chrome can be used when no explicit/bundled browser path exists; clean Windows qualification remains stage 8.
Stage 4: fixed generic Colorado questions incorrectly requiring repair-law context. Candidate checks now require requested years and decision language where requested, within a local passage rather than scattered full-page keywords; link-only listings do not satisfy requirements. Added focused regression with wrong-year, proposed-budget listing, actual vote, nonlegal Colorado and unanswerable-future cases. This is an improvement in candidate selection, not proof of semantic completeness.

Stage 5: preserved exact quote/fact/name checks, added conservative withholding for lost negation, proposal/estimate/uncertainty/bounds/conditions and opposite decision words. Generic prompt preserves scope and disagreements. Nine existing-file focused tests pass. Mechanical guards do not establish semantic truth. Scan fixture selected before execution: owned-hard-pages-v1 page 2, SCAN-42, date 2026-09-30, requested amount $1,250.50, pending/no approval.

Stages 6–7: normal defaults produced page-2 financial figures 53,127,892 and 25,708,068, no PROMPT_BUDGET. Real console citation dialog highlighted exact characters 125–571. Gateway reported gpt-6.1-sol; 7,494 input / 297 output tokens, 7,572 ms. Scan page 2 OCR was initially ineligible; visual comparison recorded reviewerKind=agent, never impersonating a human. Reviewed answer: 2026-09-30, requested $1,250.50, pending/no approval, page-2 citation. Other OCR and skipped pages remain omissions. Existing CPU reader/OCR/review/XERJ code reused without replacement. Windows Sandbox optional feature InstallState=1; clean install qualification attempted in stage 8.

Final suite, one run: 146 tests, 141 pass, 4 fail, 1 old environment-specific skip. Correction 1 regenerated the versioned operation reference, explicitly isolated the two legacy static-fetch fixtures from new automatic engines/browser, and moved XERJ server port selection below the usual Windows ephemeral range after a real adjacent gRPC collision. Only affected checks rerun: 20 pass, 0 fail. Generic answer correction preserves literal technical names and scores passage wording without URL inflation; no admission rule loosened. Technical comparison now answers both timeout and any from the same retained sources with zero withheld claims.

Coverage correction 2: removed the six-keyword ceiling for long questions and require 80 percent of meaningful terms in local context before marking candidate support. Existing collector checks: 13 pass. Final paper recheck covers machine translation and Transformer but cites secondary discussion and includes an overgeneralized same-source Q/K/V claim: NOT a full quality pass. The original paper remains unestablished. DMV remains EMPTY with three ROBOTS_UNAVAILABLE omissions, now correctly not_established. No further tuning for these criteria under the correction limit. Council original decision remains unestablished. News provides dated official notices, technical comparison passes after correction 1, future-2099 answer remains empty. PDF and reviewed scan passed. These limits block calling the entire product finished.
