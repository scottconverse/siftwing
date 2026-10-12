# Siftwing requirement and acceptance ledger

Source: Siftwing-Spec-v1.1-2026-10-10.md, sections 1-12 and appendices. This ledger preserves the full requested end state; it does not mark the original acceptance suite complete based on the narrower native Actor gate.

## Explicit architecture amendments

Scott subsequently directed reuse of Wagalo, Wigolo and Crawlee Cloud first, with a new public repository and glue only where required. The approved PRD changes the implementation architecture to TypeScript/Node plus bounded document workers and allows attributed AGPL source integration. Scheduling and platform workflows were explicitly added. The old document build hold is satisfied by the later Go instruction. These changes do not remove its evidence, no-paid-baseline, model-residency, OCR, hardware, packaging or interface proof obligations.

The named OCR/model dependencies and dated source claims remain candidates until checked against current official source and tested. Installed/configured/source-visible is not end-to-end verified. DSH and Mission Control modifications require their actual contracts and preservation of existing state.

## Current authoritative evidence

- Native Actor development gate: docs/ENGINEERING-GATE.md; published ed47049; real local Windows checks and Windows/Linux CI run 38201847627 passed all 23 tests. This proves only its documented subset.
- Fresh integration baseline: outputs outside the repository, Siftwing-M3-baseline.txt, 23 passed, 0 failed/skipped, 21391.1072 ms.
- Research checkpoint e01e427 is published: selected Wagalo engine imports, Wigolo search/extraction, durable research jobs, full-document evidence search and collections. All 54 committed checkpoint tests passed locally and GitHub CI run 38205406786 completed successfully on Windows/Linux.
- Local next-slice evidence: a Wigolo-derived Python SDK passes authenticated real-service fixture checks and builds a wheel; local-model broker/hardware operations pass fixture gates. A one-page CPU Docling/RapidOCR check passed with an observed peak worker RSS of 824352768 bytes. These results are recorded in component verification reports and do not close their full original rows.
- No original two-machine acceptance row is certified complete yet. Installer, full mixed-document OCR/quality, integrated cited synthesis, final provider/picker coverage, DSH and Mission Control remain open. The selected local 27B model load and larger OCR runs are deferred while Scott is gaming; other implementation continues.

## Original acceptance rows

Every row below is OPEN until its full listed scope is observed and retained. Partial implementation evidence is tracked in milestone reports. The source table is reproduced to prevent a local subset from silently replacing its required checks.

| ID | Milestone | Check | Required proof | Machine scope | Status |
|---|---|---|---|---|---|
| A1.1 | 1 | Baseline | DSH versions, catalogs, health, models, configs recorded; reversible edit plan | Both | OPEN |
| A1.2 | 1 | Detection | `doctor` reports `strix-halo-128` on A and `nvidia-16gb` on B; an override changes the effective profile; receipts show both | Both | OPEN |
| A1.3 | 1 | Targets frozen | Questions, sources, OCR set and `targets.toml` committed before tuning | n/a | OPEN |
| A2.1 | 2 | Fresh-cache discovery | Empty cache, no Wigolo, no keys: quality questions return relevant primary sources; recall and precision reported against targets | Both | OPEN |
| A2.2 | 2 | Engine failure | A blocked engine hands off to the next in order; all engines failing yields `PARTIAL` or `FAILED` with a gap | Both | OPEN |
| A2.3 | 2 | Engine policy | `google`, `startpage`, `auto`, `all` or invalid-only configs are rejected; a traffic capture over a full suite run shows no google.com or startpage.com requests | Both | OPEN |
| A2.4 | 2 | Council discovery | A Longmont query finds [City Council meetings](https://longmontcolorado.gov/government/city-council-meetings/) and the [agenda portal](https://longmontcolorado.gov/city-clerk/agenda-management-portal/) with no prior Wigolo call | Either | OPEN |
| A2.5 | 2 | PrimeGov | Uses [`/public/portal`](https://longmont.primegov.com/public/portal) and [`ListUpcomingMeetings`](https://longmont.primegov.com/api/v2/PublicPortal/ListUpcomingMeetings) (both 200 on Oct. 10, 12 meetings then), rechecked at run time; never the bare root (redirects to Login); empty, blocked, truncated and failed distinguished from "no meetings" | Either | OPEN |
| A2.6 | 2 | Records search | The [records search](https://records.longmontcolorado.gov/publicaccessnextgen/search/fulltext/index.html) is a JavaScript shell (`obpa_app.js`): a browser or verified underlying requests retrieve a real record with page references and real dates; a shell fetch alone fails | Either | OPEN |
| A2.7 | 2 | Isolation, politeness | Redirects, subrequests and DNS-rebinding toward an owned internal target blocked; user agent, per-host limits and conditional requests visible | Either | OPEN |
| A3.1 | 3 | OCR baseline | CPU Docling and RapidOCR process the hard-page set natively; complete page ledger; critical values checked against page images; targets met or misses fixed | Both | OPEN |
| A3.2 | 3 | Mixed PDFs | Every page processed; no duplicate passages where OCR overlaps text | Both | OPEN |
| A3.3 | 3 | Stronger engine | PaddleOCR-VL "selected" (pinned, product-installed, passes checks) or "unavailable on this box" (native routes attempted, reasons recorded, state shown in app, `doctor` and Mission Control) | Both | OPEN |
| A3.5 | 3 | Chandra opt-in | Not downloaded or run before opt-in; opt-in shows the weights license and records acceptance; runs on the old, damaged and handwritten pages of the hard-page set where available, or shows "unavailable on this box" with reasons; on Box B only as an explicit swap | Both | OPEN |
| A3.4 | 3 | OCR beside research | CPU OCR runs with the research model loaded; B never holds two GPU models; A holds a resident OCR model only with `resident_ocr = true` and a passing preflight | Both | OPEN |
| A4.1 | 4 | End-to-end | Fresh cache to cited answer on the resident local model, through OCR; critical claims checked against retained evidence | Both | OPEN |
| A4.2 | 4 | Conditional facts | The [future recreation center](https://longmontcolorado.gov/recreation-services/locations/future-recreation-center/) answer keeps conditional purchase language and hoped-for dates; does not claim the purchase closed | Either | OPEN |
| A4.3 | 4 | Agenda vs action | Scheduled items labeled as agenda; votes or actions only from supporting records | Either | OPEN |
| A4.4 | 4 | One link away | Packet, minutes or staff report followed within budget; parent and child link kept; no negative answer from the landing page alone | Either | OPEN |
| A4.5 | 4 | Ranking, cache | Relevant passages above boilerplate; agenda and minutes distinct; cache age shown; refresh works | Either | OPEN |
| A4.6 | 4 | Failures | Dead page, malformed output, over-budget prompt, cancel during generation and during OCR, corrupt or encrypted PDF, broken text layer, telemetry opt-out, extraction inside the async service: all end honestly with no endless retries | Either | OPEN |
| A5.1 | 5 | Providers | Every adapter tested at its boundary; each signed-in route (Claude, Codex, Gemini, Ollama local and hosted, LM Studio, any real remote) does a real generation with the exact model and each exposed effort; unsupported effort disabled; missing sign-in reported as readiness, not a missing adapter | Both, where routes exist | OPEN |
| A5.2 | 5 | Tool ownership | Full research on a text-only route with provider tools unavailable; receipts show Siftwing ran each step; malformed responses repaired or failed honestly | Either | OPEN |
| A5.3 | 5 | No-paid baseline | All paid and remote credentials unset: every stage works; no request to a paid endpoint | Both | OPEN |
| A5.4 | 5 | Profile defaults | A loads its default class on Vulkan at 64K; B on CUDA at 16K; preflight refuses an oversized request clearly | Both | OPEN |
| A6.1 | 6 | Clean install | Clean machine without DSH, TownReporter or prior Siftwing: baseline OCR assets present; interrupted download recovers; upgrade and removal keep user evidence; other apps untouched | Both | OPEN |
| A6.2 | 6 | Packaged quality | Quality suite on the packaged build meets targets | Both | OPEN |
| A7.1 | 7 | DSH Web | A real Web agent picks Siftwing tools; evidence shows in session; picker choices reach the backend; Wigolo and Reddit RSS and Redlib still work | DSH Web box | OPEN |
| A8.1 | 8 | DSH Desktop | Same in the separate Desktop home after Web tests; no competing model instance; Web defaults unchanged | DSH Desktop box | OPEN |
| A9.1 | 9 | Mission Control | Startup, running research and OCR, degraded dependency, failure, cancel, shutdown and recovery appear in the visible panel; existing entries intact | Mission Control box | OPEN |
| A10.1 | 10 | Coexistence | Wigolo, Reddit RSS and Redlib callable; Siftwing shutdown leaves them, model servers and monitoring intact | Both | OPEN |
| A10.2 | 10 | Hardware pass | A1.2, A2.1, A3.1, A3.3, A3.4, A3.5, A4.1, A5.3, A5.4 and A6.1 rerun on the final build on Box A (Windows) and Box B (Windows) | Both | OPEN |
| A10.3 | 10 | Report | One report per box separating inspection, automated tests, quality measurements, observed UI and real runs; every limitation listed plainly | n/a | OPEN |

## Invariants to audit throughout

Retain N1-N24 from the original specification except the explicitly amended architecture/license/program ownership choices above. In particular, never label keyword matching as semantic support; never use cache or direct URLs to hide failed discovery; retain exact source/page/time locators; keep source and OCR text separate from interpretation; bound and physically cancel work; protect private networks and secrets; record access gaps, cache age and requested/actual model receipts.

## Remaining delivery groups

1. Finish the Wagalo/Wigolo research integration and its live, deterministic and offline/restart gate.
2. Freeze and annotate the representative quality corpus and numeric targets before tuning; retain an independent holdout.
3. Deliver document classification, embedded text, required CPU OCR, page ledger and separately gated stronger-engine adapters.
4. Deliver model broker, exact connection/model/effort picker, inference scheduling, receipts, grounding/support assessment and cited answer outcomes.
5. Deliver hardware detection/override and measured preflight on both required Windows machines.
6. Deliver Python client, named CLI, HTTP/MCP parity, packaging, doctor, managed assets and upgrade/recovery/uninstall.
7. Integrate DSH Web and Desktop in sequence and Mission Control against their actual installed contracts, preserving other tools.
8. Run the complete original acceptance matrix, packaged quality suite and final hardware pass on both machines; produce one evidence report per machine.

Additional reuse candidates are assessed in ADDITIONAL-REUSE-ASSESSMENT.md. They do not reduce these obligations.
