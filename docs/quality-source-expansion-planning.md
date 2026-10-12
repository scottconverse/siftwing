# Official planning, boards and meeting source expansion

Four new official HTML snapshots were retained through the default Siftwing HTTP `web_fetch` operation. Every selected URL was observed in retained official navigation; no guessed paths or search-engine query was used. The fourth acquisition followed the Envision Longmont link from the newly retained Planning page. Previous sources and the robots-denied PrimeGov portal were not reacquired.

These are source candidates, not new corpus annotations or a measured quality score. The existing 12-question corpus remains unchanged. Exact original bytes stay in the ignored store; this document records concise provenance only.

| Source | Retrieved UTC | Bytes | SHA256 |
|---|---|---:|---|
| [Boards, Committees and Commissions](https://longmontcolorado.gov/boards-committees-and-commissions/) | 2026-10-12T17:42:35.416Z | 173481 | `04ccae4683c565d56f639a6bd3b761702912e3656d479425137bafd4a54ef22f` |
| [Planning and Development Services](https://longmontcolorado.gov/planning-and-development-services/) | 2026-10-12T17:42:35.729Z | 162714 | `ea1150bbb0d1b9e3d6bfcd83a92eabd131962d26c02de56528c94d6e63408ca2` |
| [City Council Meetings](https://longmontcolorado.gov/government/city-council-meetings/) | 2026-10-12T17:42:36.783Z | 239833 | `e313c09e9d47a3a224edbcd7f76e46bd5c68905845021f0708b21b457980a5f8` |
| [Envision Longmont In June 2016, the Longmont City Council adopted Envision Longmont, a Multimodal and Comprehensive Plan providing strategic direction and guidance for the next 10-20 years.](https://longmontcolorado.gov/planning-and-development-services/planning-and-projects/envision-longmont/) | 2026-10-12T17:42:46.060Z | 168522 | `f2ae23a8c42ec1dca4033bf6744e13b7f14c3016ee209838389c8045d7523f12` |

All four originals were read back and matched their retained length and SHA256. The receipt, derived text and observed outgoing links are in `work/quality-source-planning.json`; original blobs and evidence database are under `work/quality-source-planning-2026-10-12T17-42-33.373Z`. No full municipal source is copied into tracked fixtures. Exact snapshots are not self-contained in a public checkout; live reacquisition may yield different bytes.

Candidate evidence for the next annotation pass:

- Boards: advisory role, recruitment dates, varying term lengths, and clear separation between board recommendations and Council action. The page routes board rosters/materials to PrimeGov; those materials remain unavailable in this slice.
- Planning: department responsibilities for land use, zoning and development review; observed active-development map and distinct development/code/report destinations. Index descriptions do not establish an individual zoning decision.
- Council Meetings: distinct ordinance first/second readings, resolution requirements, restricted formal action at study/executive sessions, and public-participation rules. These can prevent false completed-action claims, but this page contains no particular meeting minutes or staff attachment.
- Envision Longmont: official page attributes adoption to Council in June 2016; describes four sections and the difference between policy, growth and implementation; links a map updated in2025 and progress dashboards. The full adopted-plan PDF, appendices and dashboard data were not fetched, so the page cannot establish implementation completion.

Observed future acquisition candidates include the adopted Envision Longmont PDF, Growth Framework, Planning & Development Services Monthly Report, Active Development Log and Map, and development-code updates. They were not acquired: the authorized four-source limit is exhausted. Remaining gaps include actual board decisions, named zoning/project approvals, staff reports and meeting attachments; no claim is made that these four pages alone finish the remaining eight-question breadth.

Execution and cleanup: two sequential owned service lifetimes reused the same isolated store. First service `127.0.0.1:64609` and follow-up `127.0.0.1:52362` were closed through `await service.close()` followed by `await platform.close()`; both native commands exited0. Final receipt reports service closed and platform closed. No owned process is running. No OCR, model/gateway call, tests/evaluation, product-source edit or registry change occurred. Exactly four source acquisitions and zero logical search rounds were used.
