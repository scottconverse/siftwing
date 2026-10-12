# Retained development source expansion

This slice used exactly four official source acquisition attempts through default Siftwing HTTP `web_fetch`, zero search rounds, unchanged 2,000,000-byte source cap, zero OCR/models. All destinations came from previously retained official navigation or links in the newly retained report index. No guessed URL grid, prior-source reacquisition or BODY_LIMIT retry occurred.

| Retained source | Bytes | SHA256 | Retrieved UTC |
|---|---:|---|---|
| [Planning & Development Services Monthly Report](https://longmontcolorado.gov/planning-and-development-services/plans-and-reports/planning-development-services-monthly-report-1/) | 151981 | `90b11538c0c9d6d84a39eb7277ab356f7ce0df001b5f09e9f5503de3f0afdd30` | 2026-10-12T17:47:43.133Z |
| [Active Development Log and Map](https://longmontcolorado.gov/planning-and-development-services/plans-and-reports/active-development-log-and-map/) | 151883 | `445439ff1c9ad85be5eab2da3ee6895bc55466d8518add2b71452fbe11afbe19` | 2026-10-12T17:47:43.349Z |
| [Growth Framework](https://longmontcolorado.gov/planning-and-development-services/planning-and-projects/growth-framework/) | 164549 | `88224d7f75768acb50f1e6059c4b8aa3eb34717dd03337bda981f21f64428a0a` | 2026-10-12T17:47:45.840Z |

The fourth attempt followed [the observed 2025 year-end planning report PDF](https://longmontcolorado.gov/wp-content/uploads/2026/01/December-2025-Month-In-Review.pdf). Product web_fetch rejected the response with `BODY_LIMIT`: response exceeded 2,000,000 bytes. No original PDF was retained, no pages rendered, no permit/statistical facts inferred, and no retry or enlarged cap was used. This is an acquisition budget limitation, not proof of unavailable municipal records or missing projects.

Original HTML bytes were read back against exact hash/length and manually inspected. Receipt/derived text/observed navigation remain in `work/quality-source-development.json`; originals are in `work/quality-source-development-2026-10-12T17-47-40.955Z/evidence/blobs`. Full municipal bytes are ignored, so a public checkout needs matching retained snapshots or controlled reacquisition.

Retained-v5 adds exactly three distinct baseline cases: reporting activities/year versus attachment upload directory; projects under review/tentative dates versus approved/completed development; and attributed expected 2035 population growth versus measured actuals and planning elements. The overall count is 20 questions (19 baseline plus one previous correlated reserved question). This meets the number alone, NOT full breadth/quality acceptance. No additional distinct holdout source was acquired: the report PDF attempt failed, so independent holdout remains open. Staff-report values, particular project approvals and actual map features remain withheld.

First owned service `127.0.0.1:55699` and follow-up `127.0.0.1:56420` each closed through awaited service.close then platform.close. Both native commands exited 0, final receipt records service/platform closed; no owned process remains. No OCR, model/gateway calls, tests, harness, evaluation, tuning, registry or product-source changes occurred. Only ignored acquisition runner/store, annotation v5, source/status documentation changed.
